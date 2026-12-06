const database = require('../database/config');
const { calcular, media, intervalos, DIA } = require('./metaCalculos');
const SILENCIO = Math.max(1, Number(process.env.SILENCIO_MIN) || 60) * 60;
const idValido = v => /^\d+$/.test(String(v)) && Number.isSafeInteger(Number(v)) && Number(v) > 0;
const erro = (status, mensagem) => Object.assign(new Error(mensagem), { status });
const executar = (sql, args = []) => database.executar(sql, args);
const deConexao = conn => async (sql, args = []) => (await conn.execute(sql, args))[0];
const podeEditar = u => ['ADMIN', 'GESTOR'].includes(String(u.perfil || '').toUpperCase());

function proteger(fn) {
    return async (req, res) => {
        try {
            if (!req.usuario || !idValido(req.usuario.idCliente)) throw erro(401, 'Cliente não identificado.');
            return await fn(req, res);
        } catch (e) {
            if (!e.status) console.error(e);
            return res.status(e.status || 500).json({ mensagem: e.status ? e.message : 'Erro ao consultar ou cadastrar meta.' });
        }
    };
}

async function amostraDoCliente(q, req, bloquear = false) {
    const canavial = req.query.canavial;
    const amostra = req.query.amostra;
    if (!idValido(canavial) || !idValido(amostra)) throw erro(400, 'Informe canavial e tratamento válidos.');
    const rows = await q(`SELECT a.id, a.fk_canavial, a.fk_insumo, a.nome,
            a.dtCicloInit, IFNULL(i.nome, 'Grupo de controle') AS insumo
        FROM amostra a JOIN canavial ca ON ca.id = a.fk_canavial
        LEFT JOIN insumo i ON i.id = a.fk_insumo
        WHERE ca.id = ? AND a.id = ? AND ca.fk_cliente = ? AND ca.ativo = 1
        AND (a.fk_insumo IS NULL OR i.fk_cliente = ca.fk_cliente)
        ${bloquear ? 'FOR UPDATE' : ''}`, [Number(canavial), Number(amostra), req.usuario.idCliente]);
    if (!rows.length) throw erro(404, 'Tratamento não encontrado neste canavial.');
    return rows[0];
}

const tratamentos = proteger(async (req, res) => {
    if (!idValido(req.query.canavial)) throw erro(400, 'Informe o canavial.');
    const rows = await executar(`SELECT idAmostra AS id, amostra, idInsumo, insumo
        FROM vw_dash_tratamentos
        WHERE idCanavial = ? AND idCliente = ? AND insumoAtivo = 1
        ORDER BY idInsumo IS NULL, insumo, idAmostra`, [Number(req.query.canavial), req.usuario.idCliente]);
    // ID da amostra, não do insumo: diferencia experimentos do mesmo produto.
    return res.json(rows);
});

async function agoraBanco(q, amostra, simulado) {
    const r = await q(`SELECT UNIX_TIMESTAMP(agora) AS agora FROM vw_dash_contexto WHERE idAmostra=? AND simulado=?`, [amostra,simulado]);
    return Number(r[0].agora);
}

async function modo(q, amostra) {
    const r = await q(`SELECT COUNT(*) AS total FROM colmo WHERE fk_amostra = ? AND ativo = 1 AND simulado = 0`, [amostra]);
    return Number(r[0].total) > 0 ? 0 : 1;
}

async function ultimas(q, amostra, simulado, ref, metaId = null) {
    // LEFT JOIN mantém colmos sem leitura, para medir cobertura corretamente.
    return q(`SELECT c.id, l.altura, UNIX_TIMESTAMP(l.dtLeitura) AS ts, c.ativo, CASE WHEN l.acelerado=1 THEN TIMESTAMPDIFF(SECOND,l.dtReal,NOW()) ELSE NULL END AS idadeSegundos
        FROM colmo c
        LEFT JOIN vw_leitura_relogio l ON l.id = (
            SELECT l2.id FROM vw_leitura_relogio l2 WHERE l2.fk_colmo = c.id
              AND l2.dtLeitura <= FROM_UNIXTIME(?)
            ORDER BY l2.dtLeitura DESC, l2.id DESC LIMIT 1
        )
        WHERE c.fk_amostra = ? AND c.simulado = ?
        AND ((? IS NULL AND c.ativo = 1) OR EXISTS (
            SELECT 1 FROM meta_colmo mc WHERE mc.fk_meta = ? AND mc.fk_colmo = c.id
        )) ORDER BY c.id`, [ref, amostra, simulado, metaId, metaId]);
}
const recentes = (rows, ref) => rows.filter(r => r.altura !== null && r.ts !== null && (r.idadeSegundos == null ? Number(r.ts) >= ref - SILENCIO : Number(r.idadeSegundos) >= 0 && Number(r.idadeSegundos) <= SILENCIO) && Number(r.ts) <= ref && Number(r.altura) >= 0);

const cadastrarMeta = proteger(async (req, res) => {
    if (!podeEditar(req.usuario) || !idValido(req.usuario.idUsuario)) throw erro(403, 'Somente ADMIN e GESTOR podem cadastrar metas.');
    const alvo = Number(req.body && req.body.alturaMeta);
    const data = req.body && req.body.dataLimite;
    if (!Number.isFinite(alvo) || alvo <= 0 || alvo > 99999.9 || Math.abs(alvo * 10 - Math.round(alvo * 10)) > 1e-7 || typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) throw erro(400, 'Informe altura positiva (uma casa decimal) e data limite válida.');
    const dt = new Date(data + 'T00:00:00Z');
    if (!Number.isFinite(dt.getTime()) || dt.toISOString().slice(0,10) !== data) throw erro(400, 'Data limite inválida.');
    const conn = await database.pool.getConnection();
    try {
        await conn.beginTransaction();
        const q = deConexao(conn);
        const a = await amostraDoCliente(q, req, true);
        const simulado = await modo(q, a.id);
        const agora = await agoraBanco(q, a.id, simulado);
        const limite = await q("SELECT UNIX_TIMESTAMP(CONCAT(?, ' 23:59:59')) AS limite", [data]);
        const prazo = Number(limite[0].limite);
        if (!prazo || prazo - agora < DIA) throw erro(400, 'O prazo precisa ser de pelo menos 24 horas.');
        const colmos = await ultimas(q, a.id, simulado, agora);
        const validos = recentes(colmos, agora);
        if (!colmos.length || validos.length !== colmos.length) throw erro(409, 'Todos os colmos do grupo precisam de uma leitura recente para iniciar a meta.');
        const inicial = Math.round(media(validos.map(r => r.altura)) * 1000) / 1000;
        if (alvo <= inicial) throw erro(400, 'A meta precisa ser maior que a altura média inicial.');
        await q("UPDATE meta SET status = 'SUBSTITUIDA' WHERE fk_amostra = ? AND status = 'VIGENTE'", [a.id]);
        const r = await q(`INSERT INTO meta (fk_amostra, fk_usuario, alturaInicial, alturaMeta, dtInicio, dtLimite, simulado)
          VALUES (?, ?, ?, ?, FROM_UNIXTIME(?), FROM_UNIXTIME(?), ?)`, [a.id, req.usuario.idUsuario, inicial, alvo, agora, prazo, simulado]);
        const placeholders = validos.map(() => '(?, ?, ?)').join(',');
        await q('INSERT INTO meta_colmo (fk_meta, fk_colmo, alturaInicial) VALUES ' + placeholders,
            validos.flatMap(c => [r.insertId, c.id, c.altura]));
        await conn.commit();
        return res.status(201).json({ id: r.insertId, alturaInicial: inicial });
    } catch (e) { await conn.rollback(); throw e; }
    finally { conn.release(); }
});

// A consulta ao painel utiliza as views da migração SQL. O cadastro da meta
// permanece transacional e consulta as tabelas diretamente para validar a coorte.
const numero = v => v === null || v === undefined ? null : Number(v);
const painel = proteger(async (req, res) => {
    if (!idValido(req.query.canavial) || !idValido(req.query.amostra)) {
        throw erro(400, 'Informe canavial e tratamento válidos.');
    }
    const args = [req.usuario.idCliente, Number(req.query.canavial), Number(req.query.amostra)];
    const filtro = 'WHERE idCliente = ? AND idCanavial = ? AND idAmostra = ?';
    // Snapshot consistente das tabelas durante a leitura do painel.
    const conn = await database.pool.getConnection();
    try {
        await conn.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        await conn.beginTransaction();
        const q = deConexao(conn);
        const [k] = await q(`SELECT *, UNIX_TIMESTAMP(agora) AS agoraTs,
            UNIX_TIMESTAMP(referencia) AS refTs, UNIX_TIMESTAMP(dtInicio) AS inicioTs,
            UNIX_TIMESTAMP(dtLimite) AS limiteTs, DATE_FORMAT(dtLimite, '%Y-%m-%d') AS dataLimite,
            (SELECT UNIX_TIMESTAMP(r.diaAtual) FROM sensor_relogio r WHERE r.fk_canavial=vw_dash_kpis.idCanavial AND vw_dash_kpis.simulado=1) AS diaVirtual,
            (SELECT sd.fk_colmo FROM sensor_demo sd JOIN colmo c ON c.id=sd.fk_colmo WHERE sd.fk_cliente=vw_dash_kpis.idCliente AND c.fk_amostra=vw_dash_kpis.idAmostra) AS sensorDemoColmo,
            (SELECT sd.ultimaOrigem FROM sensor_demo sd JOIN colmo c ON c.id=sd.fk_colmo WHERE sd.fk_cliente=vw_dash_kpis.idCliente AND c.fk_amostra=vw_dash_kpis.idAmostra) AS sensorOrigem
            FROM vw_dash_kpis ${filtro}`, args);
        if (!k) throw erro(404, 'Tratamento não encontrado neste canavial.');
        const agora = Number(k.agoraTs), ref = Number(k.refTs);
        const meta = k.idMeta === null ? null : { id: k.idMeta, alturaInicial: k.alturaInicial,
            alturaMeta: k.alturaMeta, inicio: Number(k.inicioTs), limite: Number(k.limiteTs) };
        const total = Number(k.totalColmos);
        const colmos = await q(`SELECT idColmo AS id, altura, ts, tsReal, idadeSegundos FROM vw_dash_ultimas_leituras ${filtro}`, args);
        const validos = recentes(colmos, ref);
        const atual = total > 0 && validos.length === total && Number(k.colmosValidos) === total
            && numero(k.idadeMaxSegundos) !== null && Number(k.idadeMaxSegundos) <= SILENCIO
            ? numero(k.alturaAtual) : null;
        const historico = await q(`SELECT ts, alturaMedia AS altura FROM vw_dash_evolucao ${filtro}
            AND ts <= ? ORDER BY ts`, [...args, ref]);
        const pontos = historico.map(p => ({ ts: Number(p.ts), altura: Number(p.altura) }));
        const barras = await q(`SELECT inicio, fim, dias, ritmo FROM vw_dash_ritmo_diario ${filtro}
            AND fim <= ? ORDER BY fim`, [...args, ref]);
        const intervalosMedidos = barras.map(b => ({ inicio: Number(b.inicio), fim: Number(b.fim),
            dias: Number(b.dias), ritmo: Number(b.ritmo) }));
        // A view fornece os pontos diários; acrescente o snapshot atual, se novo.
        if (atual !== null) {
            const ts = Math.max(...validos.map(r => Number(r.ts)));
            const anterior = pontos[pontos.length - 1];
            if (!anterior || ts > anterior.ts) {
                const ponto = { ts, altura: atual };
                if (anterior) intervalosMedidos.push(...intervalos([anterior, ponto]));
                pontos.push(ponto);
            }
        }
        const metricas = calcular(meta, atual, agora, ref);
        // Use as fórmulas da view, respeitando a cobertura e SILENCIO_MIN.
        // A função pura mantém as regras de classificação e projeção da API.
        if (metricas) {
            metricas.esperado = numero(k.progressoEsperado);
            metricas.necessario = numero(k.ritmoPlanejado);
            if (atual !== null) {
                metricas.progresso = numero(k.progressoMeta);
                metricas.ritmo = numero(k.ritmoDiario);
                metricas.desvio = metricas.progresso - metricas.esperado;
            }
        }
        const ritmoSemMeta = !meta && atual !== null && pontos.length > 1 && ref - pontos[0].ts >= DIA
            ? (atual - pontos[0].altura) / ((ref - pontos[0].ts) / DIA) : null;
        const controleValido = numero(k.alturaControle) !== null && numero(k.controleIdadeMaxSegundos) !== null
            && Number(k.controleIdadeMaxSegundos) <= SILENCIO && numero(k.alturaControleInicial)!==null
            && numero(k.controleInicialIdadeSegundos)!==null && Number(k.controleInicialIdadeSegundos)<=SILENCIO;
        const alertas = await q(`SELECT id, tipo, mensagem, dtGerado, identificacao
            FROM vw_dash_alertas ${filtro} ORDER BY dtGerado DESC`, args);
        const sensorPontos = k.sensorDemoColmo ? (await q(`SELECT UNIX_TIMESTAMP(l.dtLeitura) AS ts, UNIX_TIMESTAMP(l.dtReal) AS tsReal, l.altura, l.distancia, sc.alturaReal, sc.origem, sc.crescimentoAcumulado
          FROM vw_dash_tratamentos t JOIN sensor_demo sd ON sd.fk_cliente=t.idCliente JOIN colmo c ON c.id=sd.fk_colmo AND c.fk_amostra=t.idAmostra
          JOIN vw_leitura_relogio l ON l.fk_colmo=c.id LEFT JOIN sensor_demo_captura sc ON sc.fk_leitura=l.id
          WHERE t.idCliente=? AND t.idCanavial=? AND t.idAmostra=? AND l.dtLeitura<=FROM_UNIXTIME(?)
          ORDER BY l.dtLeitura DESC,l.id DESC LIMIT 60`,[...args,agora])).reverse().map(l=>({ts:Number(l.ts),tsReal:Number(l.tsReal),altura:Number(l.altura),distancia:Number(l.distancia),alturaReal:numero(l.alturaReal),origem:l.origem||null,crescimentoAcumulado:numero(l.crescimentoAcumulado)})) : null;
        const alturaSensorAtual = sensorPontos?.length && Number(k.idadeMaxSegundos)<=SILENCIO ? sensorPontos.at(-1).altura : null;
        const avisos=[];
        if(total===0||validos.length<total)avisos.push('Cobertura de leituras insuficiente na referência.');
        if(metricas?.status==='ABAIXO')avisos.push('Crescimento abaixo do planejamento.');
        if(metricas?.status==='PRAZO_VENCIDO')avisos.push('Prazo encerrado sem atingir a meta.');
        if(metricas?.projetada!=null&&metricas.restantes>0&&metricas.projetada<metricas.alvo)avisos.push('Projeção abaixo da altura desejada.');
        await conn.commit();
        return res.json({ grupo: { id: k.idAmostra, nome: k.amostra, insumo: k.insumo, controle: k.idInsumo === null },
            meta: meta ? { id: meta.id, dataLimite: k.dataLimite, inicio: meta.inicio, limite: meta.limite } : null,
            metricas, alturaAtual: atual, ritmoSemMeta,
            ganhoSobreControle: atual === null || !controleValido ? null : numero(k.ganhoSobreControle),
            cobertura: { medidos: validos.length, total }, simulado: Boolean(Number(k.simulado)), referencia: ref,
            pontos, historicoEstatico: Number(k.simulado)===1 && k.diaVirtual==null, acelerado:k.diaVirtual!=null, diaVirtual:numero(k.diaVirtual), ultimaLeituraReal:colmos.some(c=>c.tsReal!=null)?Math.max(...colmos.filter(c=>c.tsReal!=null).map(c=>Number(c.tsReal))):null, sensorDemo:Boolean(k.sensorDemoColmo),sensorOrigem:k.sensorOrigem||null,sensorPontos,alturaSensorAtual, intervalos: intervalosMedidos, alertas, avisos, ultimaLeitura: numero(k.ultimaLeituraTs), podeEditar: podeEditar(req.usuario) });
    } catch (e) { await conn.rollback(); throw e; }
    finally { conn.release(); }
});
module.exports = { tratamentos, painel, cadastrarMeta };
