// Coletor físico isolado: não utiliza Math.random nem relógio virtual.
const path = require('node:path');
require('dotenv').config({path:path.join(__dirname,'..','.env')});
const {pool} = require('../src/database/config');
const {medir} = require('./medidas');
const MARCADOR = 'ARDUINO-AO-VIVO-01';
const email = String(process.env.SENSOR_CLIENTE_EMAIL || '').trim().toLowerCase();
const referencia = Number(process.env.SENSOR_ALTURA_CM);
const indice = Number(process.env.SENSOR_CAMPO_SERIAL || 0);
const intervalo = 2000;
let porta, encerrando = false, emAndamento = Promise.resolve(), ocupado = false, ultima = 0;
function interpretar(linha, campo = 0) {
    const valor = String(linha).trim().split(';')[campo]?.trim();
    if (!valor || !/^\d+(?:\.\d+)?$/.test(valor)) return null;
    const n = Number(valor);
    return Number.isFinite(n) && n > 0 ? n : null;
}
async function provisionar() {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        const [clientes] = await conn.execute(`SELECT cl.id FROM cliente cl JOIN usuario u ON u.fk_cliente=cl.id WHERE u.email=? AND u.ativo=1 AND cl.ativo=1 FOR UPDATE`,[email]);
        if (!clientes.length) throw Error('SENSOR_CLIENTE_EMAIL não corresponde a um usuário ativo.');
        const cliente = clientes[0].id;
        const [existentes] = await conn.execute(`SELECT c.id, c.distanciaSolo, c.ativo, c.simulado, ca.ativo AS canavialAtivo, a.status FROM colmo c JOIN amostra a ON a.id=c.fk_amostra JOIN canavial ca ON ca.id=a.fk_canavial WHERE ca.fk_cliente=? AND c.identificacao=? FOR UPDATE`,[cliente,MARCADOR]);
        if (existentes.length > 1) throw Error('Há mais de um colmo Arduino ao vivo. Revise o gerenciamento.');
        let colmo;
        if (existentes.length) {
            const c = existentes[0];
            if (!Number(c.ativo) || !Number(c.canavialAtivo) || Number(c.simulado) || c.status !== 'EM_ANDAMENTO') throw Error('O conjunto físico está inativo ou incompatível.');
            if (Number(c.distanciaSolo) !== referencia) throw Error('A calibração mudou. Preserve o histórico e use a referência original ou configure outro conjunto físico.');
            colmo = c.id;
        } else {
            const [ca] = await conn.execute('INSERT INTO canavial(fk_cliente,nome,metaAltura) VALUES (?,?,?)',[cliente,'Arduino — tempo real',referencia]);
            const [a] = await conn.execute('INSERT INTO amostra(fk_canavial,fk_insumo,nome,dtCicloInit) VALUES (?,NULL,?,CURRENT_DATE)',[ca.insertId,'Amostra física']);
            const [c] = await conn.execute('INSERT INTO colmo(fk_amostra,identificacao,distanciaSolo,simulado) VALUES (?,?,?,0)',[a.insertId,MARCADOR,referencia]);
            colmo = c.insertId;
        }
        await conn.commit(); return {cliente,colmo};
    } catch(e) { await conn.rollback(); throw e; } finally {conn.release();}
}
async function iniciar() {
    if (!email || !Number.isFinite(referencia) || referencia < 0.1 || referencia > 99999.9 || Math.abs(referencia*10-Math.round(referencia*10))>1e-7 || ![0,1].includes(indice)) throw Error('Configure SENSOR_CLIENTE_EMAIL, SENSOR_ALTURA_CM (cm, uma casa decimal) e SENSOR_CAMPO_SERIAL (0 ou 1).');
    const {cliente,colmo} = await provisionar();
    const {SerialPort,ReadlineParser}=require('serialport');
    const portas=await SerialPort.list();
    const normalizar=s=>String(s||'').toLowerCase().replace(/^0x/,'').replace(/^0+/,'');
    const caminho=process.env.SENSOR_PORTA || portas.find(p=>normalizar(p.vendorId)==='2341'&&normalizar(p.productId)==='43')?.path;
    if (!caminho) throw Error('Arduino não encontrado. Configure SENSOR_PORTA com a porta serial correta.');
    porta = new SerialPort({path:caminho,baudRate:9600,autoOpen:false});
    porta.on('error',e=>console.error('Serial:',e.message));
    porta.on('close',()=>{if(!encerrando)console.warn('Arduino desconectado. Reinicie o coletor para reconectar.');});
    porta.pipe(new ReadlineParser({delimiter:'\n'})).on('data',linha=>{
        if (encerrando || ocupado || Date.now()-ultima < intervalo) return;
        const d = interpretar(linha,indice);
        const m = d === null ? null : medir(d,referencia);
        if (!m) return;
        ocupado=true;
        emAndamento=pool.execute(`INSERT INTO leitura(fk_colmo,distancia,altura) SELECT c.id,?,? FROM colmo c JOIN amostra a ON a.id=c.fk_amostra JOIN canavial ca ON ca.id=a.fk_canavial JOIN cliente cl ON cl.id=ca.fk_cliente WHERE c.id=? AND ca.fk_cliente=? AND c.identificacao=? AND c.distanciaSolo=? AND c.simulado=0 AND c.ativo=1 AND ca.ativo=1 AND cl.ativo=1 AND a.status='EM_ANDAMENTO'`,[m.distancia,m.altura,colmo,cliente,MARCADOR,referencia]).then(([r])=>{if(r.affectedRows){ultima=Date.now();console.log(`Arduino: distância ${m.distancia} cm | altura ${m.altura} cm`);}else console.warn('Conjunto físico indisponível.');}).catch(e=>console.error('MySQL:',e.code||e.message)).finally(()=>{ocupado=false;});
    });
    await new Promise((resolve,reject)=>porta.open(e=>e?reject(e):resolve()));
    console.log('Arduino ao vivo:',caminho,'| cliente:',cliente,'| colmo:',colmo);
}
async function encerrar(){if(encerrando)return;encerrando=true;await emAndamento;if(porta?.isOpen)await new Promise(r=>porta.close(()=>r()));await pool.end();}
if(require.main===module){process.on('SIGINT',()=>encerrar().catch(console.error));process.on('SIGTERM',()=>encerrar().catch(console.error));iniciar().catch(async e=>{console.error(e.message);process.exitCode=1;await encerrar();});}
module.exports={interpretar};
