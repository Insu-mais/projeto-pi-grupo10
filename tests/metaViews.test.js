// Testa a integração controller/views sem servidor MySQL.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const DIA = 86400;
const inicio = 1800000000;
const ref = inicio + 10 * DIA;
let dados, chamadas, liberado, rollback;
const db = {
    executar: async (sql, args) => {
        chamadas.push({ sql, args });
        return dados.tratamentos;
    },
    pool: { getConnection: async () => ({
        query: async () => {}, beginTransaction: async () => {}, commit: async () => {},
        rollback: async () => { rollback = true; }, release: () => { liberado = true; },
        execute: async (sql, args) => {
            chamadas.push({ sql, args });
            if (sql.includes('LIMIT 60')) return [dados.sensorPontos || []];
            const nome = sql.match(/FROM (vw_dash_\w+)/)[1];
            return [dados[nome]];
        }
    }) }
};
const load = Module._load;
let controller;
try {
    Module._load = function (name, ...args) { return name === '../database/config' ? db : load.call(this, name, ...args); };
    controller = require('../src/controllers/metaController');
} finally { Module._load = load; }
function preparar() {
    chamadas = []; liberado = false; rollback = false;
    dados = {
        tratamentos: [{ id: 2, idInsumo: 5, insumo: 'Nitrogênio', amostra: 'Grupo A' }],
        vw_dash_kpis: [{ idAmostra: 2, amostra: 'Grupo A', insumo: 'Nitrogênio', idInsumo: 5,
            idMeta: 1, alturaInicial: '120', alturaMeta: '180', inicioTs: inicio,
            limiteTs: inicio + 30 * DIA, agoraTs: ref, refTs: ref, dataLimite: '2027-02-14',
            simulado: 0, totalColmos: 2, colmosValidos: 2, idadeMaxSegundos: 30,
            alturaAtual: '135', alturaControle: '126', controleIdadeMaxSegundos: 30, alturaControleInicial:'120', controleInicialIdadeSegundos:30,
            progressoMeta: '25', progressoEsperado: '33.333333333333', ritmoDiario: '1.5',
            ritmoPlanejado: '2', ganhoSobreControle: '9', alertasAbertos: 1 }],
        vw_dash_ultimas_leituras: [{ id: 1, altura: '130', ts: ref-30 }, { id: 2, altura: '140', ts: ref }],
        vw_dash_evolucao: [{ ts: inicio, altura: '120' }, { ts: ref, altura: '135' }],
        vw_dash_ritmo_diario: [{ inicio, fim: ref, dias: '10', ritmo: '1.5' }],
        vw_dash_alertas: [{ id: 5, tipo: 'TESTE', mensagem: 'Teste', identificacao: 'A' }]
    };
}
async function chamar(fn, query = { canavial: '1', amostra: '2' }) {
    const res = { codigo: 200, status(n) { this.codigo=n; return this; }, json(v) { this.body=v; return this; } };
    await fn({ usuario: { idCliente: 8, perfil: 'GESTOR' }, query }, res);
    return res;
}
test('lista de tratamentos filtra cliente e canavial', async () => {
    preparar(); const res = await chamar(controller.tratamentos);
    assert.equal(res.codigo, 200); assert.deepEqual(res.body, dados.tratamentos);
    assert.match(chamadas[0].sql, /FROM vw_dash_tratamentos/);
    assert.deepEqual(chamadas[0].args, [1, 8]);
});
test('painel usa as views e mantém o contrato do front-end', async () => {
    preparar(); const { codigo, body } = await chamar(controller.painel);
    assert.equal(codigo, 200); assert.equal(body.metricas.progresso,25); assert.equal(body.metricas.ritmo,1.5);
    assert.equal(body.metricas.status,'ABAIXO'); assert.equal(body.ganhoSobreControle,9);
    assert.equal(body.alertas.length,1); assert.equal(body.intervalos[0].ritmo,1.5);
    assert.deepEqual(body.cobertura,{ medidos:2,total:2 }); assert.equal(liberado,true);
    for(const c of chamadas) {
        assert.match(c.sql,/WHERE idCliente = \? AND idCanavial = \? AND idAmostra = \?/);
        assert.deepEqual(c.args.slice(0,3),[8,1,2]);
    }
});
test('leituras antigas ou incompletas suprimem KPIs observadas, não viram zero', async () => {
    preparar(); dados.vw_dash_ultimas_leituras[0].ts=ref-DIA;
    dados.vw_dash_kpis[0].idadeMaxSegundos=DIA;
    const { body }=await chamar(controller.painel);
    assert.equal(body.alturaAtual,null); assert.equal(body.metricas.progresso,null);
    assert.equal(body.metricas.ritmo,null); assert.equal(body.ganhoSobreControle,null);
    assert.equal(body.metricas.status,'SEM_DADOS'); assert.equal(body.cobertura.medidos,1);
});
test('controle desatualizado não gera diferença enganosa', async () => {
    preparar(); dados.vw_dash_kpis[0].controleIdadeMaxSegundos=DIA;
    const { body }=await chamar(controller.painel);
    assert.equal(body.ganhoSobreControle,null); assert.equal(body.metricas.progresso,25);
});
test('amostra fora do cliente retorna 404 sem consultar outras views', async () => {
    preparar(); dados.vw_dash_kpis=[]; const res=await chamar(controller.painel);
    assert.equal(res.codigo,404); assert.equal(chamadas.length,1);
    assert.equal(rollback,true); assert.equal(liberado,true);
});
test('grupo sem meta mantém ritmo histórico e sem porcentagem', async () => {
    preparar(); dados.vw_dash_kpis[0].idMeta=null;
    const {body}=await chamar(controller.painel);
    assert.equal(body.meta,null); assert.equal(body.metricas,null); assert.equal(body.ritmoSemMeta,1.5);
});
test('grupo padrão devolve série por minuto sem alterar a série diária', async () => {
    preparar();
    dados.vw_dash_kpis[0].sensorDemoColmo=44;
    dados.vw_dash_kpis[0].sensorOrigem='HIBRIDO';
    dados.sensorPontos=[{ts:ref,altura:'240.2',distancia:'159.8',alturaReal:'240',origem:'HIBRIDO',crescimentoAcumulado:'0.2'},{ts:ref-60,altura:'239.8',distancia:'160.2'}];
    const {codigo,body}=await chamar(controller.painel);
    assert.equal(codigo,200); assert.equal(body.sensorDemo,true);
    assert.equal(body.sensorOrigem,'HIBRIDO'); assert.equal(body.alturaSensorAtual,240.2); assert.equal(body.sensorPontos.at(-1).alturaReal,240);
    assert.deepEqual(body.sensorPontos.map(p=>p.ts),[ref-60,ref]);
    assert.equal(body.pontos.length,2);assert.equal(body.intervalos.length,1);
    assert.deepEqual(chamadas.find(c=>c.sql.includes('LIMIT 60')).args,[8,1,2,ref]);
});
