// Data Acquino | 1 minuto real = 1 dia de cultivo demonstrativo.
require('dotenv').config({path:require('node:path').join(__dirname,'..','.env')});
const express = require('express');
const {pool} = require('../src/database/config');
const {interpretarSerial,medir,crescerDia,usaArduino} = require('./medidas');
const INTERVALO=60000;
const modo=(process.env.SENSOR_MODO||'simulado').toLowerCase();
// Somente canaviais explicitamente autorizados recebem novas leituras demonstrativas.
const idsTexto=String(process.env.SENSOR_CANAVIAL_IDS||'').trim();
const idsCanaviais=idsTexto.split(',').map(s=>s.trim());
const idsValidos=idsTexto!=='' && idsCanaviais.every(s=>/^\d+$/.test(s) && Number.isSafeInteger(Number(s)) && Number(s)>0 && Number(s)<=2147483647);
const canaviaisPermitidos=idsValidos?[...new Set(idsCanaviais.map(Number))]:[];
const referencia=Number(process.env.SENSOR_ALTURA_CM||400);
const ultimas=[];
let amostraSerial=null,porta,servidor,timer,encerrando=false,emAndamento=Promise.resolve();
async function alertarQueda(conn,colmo,mensagem){
    const [abertos]=await conn.execute("SELECT id FROM alerta WHERE fk_colmo=? AND tipo='QUEDA_ALTURA' AND status='ABERTO' LIMIT 1",[colmo]);
    if(!abertos.length)await conn.execute("INSERT INTO alerta (fk_colmo,tipo,mensagem) VALUES (?,'QUEDA_ALTURA',?)",[colmo,mensagem]);
}
async function registrarCanavial(id,captura){
    if(!canaviaisPermitidos.includes(Number(id)))return 0;
    const conn=await pool.getConnection();
    try{
        await conn.beginTransaction();
        const [can]=await conn.execute('SELECT ca.id,ca.fk_cliente,ca.metaAltura FROM canavial ca JOIN cliente cl ON cl.id=ca.fk_cliente WHERE ca.id=? AND ca.ativo=1 AND cl.ativo=1 FOR UPDATE',[id]);
        if(!can.length){await conn.commit();return 0;}
        const [relogios]=await conn.execute('SELECT diaAtual, TIMESTAMPDIFF(SECOND,dtUltima,NOW()) AS segundos FROM sensor_relogio WHERE fk_canavial=? FOR UPDATE',[id]);
        if(relogios.length && Number(relogios[0].segundos)<60){await conn.commit();return 0;}
        const [grupos]=await conn.execute(`SELECT c.id AS colmo,c.distanciaSolo,a.id AS amostra,(sd.fk_colmo IS NOT NULL) AS padrao
          FROM colmo c JOIN amostra a ON a.id=c.fk_amostra JOIN canavial ca ON ca.id=a.fk_canavial
          LEFT JOIN insumo i ON i.id=a.fk_insumo LEFT JOIN sensor_demo sd ON sd.fk_colmo=c.id AND sd.fk_cliente=ca.fk_cliente
          WHERE ca.id=? AND c.ativo=1 AND c.simulado=1 AND a.status='EM_ANDAMENTO'
            AND (a.fk_insumo IS NULL OR (i.ativo=1 AND i.fk_cliente=ca.fk_cliente)) ORDER BY c.id FOR UPDATE`,[id]);
        const preparados=[];
        for(const g of grupos){
            const fisico=usaArduino(g,modo);
            // Somente o primeiro conjunto reservado do cliente usa Arduino. Os demais não dependem da serial.
            if(fisico && !captura)continue;
            const ref=fisico?referencia:Number(g.distanciaSolo);
            const [anteriores]=await conn.execute(`SELECT l.altura,sc.alturaReal,sc.crescimentoAcumulado FROM leitura l
                LEFT JOIN sensor_demo_captura sc ON sc.fk_leitura=l.id WHERE l.fk_colmo=? ORDER BY l.dtLeitura DESC,l.id DESC LIMIT 1`,[g.colmo]);
            const anterior=anteriores[0];
            // Canas simuladas começam em 120 cm (ou menor, respeitando a referência).
            const inicial=Math.min(110+Math.random()*20,ref-0.1);
            const medida=fisico?medir(captura.distancia,ref):medir(ref-inicial,ref);
            if(!medida){if(fisico)await alertarQueda(conn,g.colmo,'Captura fora da calibração; leitura não gravada.');continue;}
            const resultado=crescerDia(medida,anterior,Math.random,350);
            if(!resultado){if(fisico)await alertarQueda(conn,g.colmo,'Calibração incompatível com altura anterior; leitura não gravada.');continue;}
            if(fisico && resultado.quedaDetectada)await alertarQueda(conn,g.colmo,`Queda na altura física (${medida.altura} cm); crescimento demonstrativo preservado.`);
            preparados.push({g,fisico,medida,resultado});
        }
        if(!preparados.length){await conn.commit();return 0;}
        // Relógio avança uma vez por rodada bem-sucedida, não por colmo; não avança desligado.
        await conn.execute(`INSERT INTO sensor_relogio (fk_canavial,diaAtual,dtUltima) VALUES (?,NOW(),NOW())
            ON DUPLICATE KEY UPDATE diaAtual=DATE_ADD(diaAtual,INTERVAL 1 DAY),dtUltima=NOW()`,[id]);
        for(const {g,fisico,medida,resultado} of preparados){
            const origem=fisico?'HIBRIDO':'SIMULADO';
            if(fisico)await conn.execute('UPDATE colmo SET distanciaSolo=? WHERE id=?',[medida.referencia,g.colmo]);
            const [leitura]=await conn.execute('INSERT INTO leitura (fk_colmo,distancia,altura) VALUES (?,?,?)',[g.colmo,resultado.distancia,resultado.altura]);
            await conn.execute('INSERT INTO sensor_dia (fk_leitura,diaSimulado) SELECT ?,diaAtual FROM sensor_relogio WHERE fk_canavial=?',[leitura.insertId,id]);
            await conn.execute('INSERT INTO sensor_demo_captura (fk_leitura,origem,distanciaReal,alturaReal,crescimentoAcumulado) VALUES (?,?,?,?,?)',[leitura.insertId,origem,fisico?medida.distancia:null,fisico?medida.altura:null,resultado.crescimentoAcumulado]);
            if(g.padrao)await conn.execute('UPDATE sensor_demo SET ultimaOrigem=? WHERE fk_colmo=?',[origem,g.colmo]);
        }
        // Meta inicial automática apenas do conjunto reservado, com prazo virtual de 30 dias.
        for(const {g,medida,resultado} of preparados.filter(x=>Number(x.g.padrao)===1)){
            const [metas]=await conn.execute('SELECT id FROM meta WHERE fk_amostra=? LIMIT 1',[g.amostra]);
            if(metas.length)continue;
            const [usuarios]=await conn.execute("SELECT id FROM usuario WHERE fk_cliente=? AND ativo=1 AND perfil='ADMIN' ORDER BY id LIMIT 1",[can[0].fk_cliente]);
            const alvo=Math.min(350,medida.referencia-0.1);
            if(usuarios.length && alvo>resultado.altura){
                const [meta]=await conn.execute(`INSERT INTO meta (fk_amostra,fk_usuario,alturaInicial,alturaMeta,dtInicio,dtLimite,simulado)
                    SELECT ?,?,?,?,diaAtual,DATE_ADD(diaAtual,INTERVAL 30 DAY),1 FROM sensor_relogio WHERE fk_canavial=?`,[g.amostra,usuarios[0].id,resultado.altura,alvo,id]);
                await conn.execute('INSERT INTO meta_colmo (fk_meta,fk_colmo,alturaInicial) VALUES (?,?,?)',[meta.insertId,g.colmo,resultado.altura]);
            }
        }
        await conn.commit();return preparados.length;
    }catch(e){await conn.rollback();throw e;}finally{conn.release();}
}
async function coletar(){
    const captura=amostraSerial && Date.now()-amostraSerial.ts<=120000?amostraSerial:null;amostraSerial=null;
    const marcadores=canaviaisPermitidos.map(()=>'?').join(',');
    const [canaviais]=await pool.execute(`SELECT DISTINCT ca.id FROM canavial ca JOIN amostra a ON a.fk_canavial=ca.id JOIN colmo c ON c.fk_amostra=a.id WHERE ca.ativo=1 AND c.ativo=1 AND c.simulado=1 AND ca.id IN (${marcadores}) ORDER BY ca.id`,canaviaisPermitidos);
    let total=0;
    for(const c of canaviais){try{total+=await registrarCanavial(c.id,captura);}catch(e){console.error('Falha no canavial',c.id,e.code||e.message);}}
    if(captura){ultimas.push(captura.distancia);if(ultimas.length>60)ultimas.shift();}
    console.log('Rodada de coleta:',total,'colmos; Arduino:',captura?'captura recebida':'sem captura nova');
}
function agendar(){if(encerrando)return;emAndamento=coletar().catch(e=>console.error(e.message)).finally(()=>{if(!encerrando)timer=setTimeout(agendar,INTERVALO);});}
async function iniciar(){
    if(!idsValidos)throw Error('Configure SENSOR_CANAVIAL_IDS com os IDs dos canaviais de simulação contínua (ex.: 2,5). Não inclua o Talhão Principal histórico.');
    const marcadores=canaviaisPermitidos.map(()=>'?').join(',');
    const [alvos]=await pool.execute(`SELECT id,nome,ativo FROM canavial WHERE id IN (${marcadores})`,canaviaisPermitidos);
    if(alvos.length!==canaviaisPermitidos.length || alvos.some(c=>!Number(c.ativo) || String(c.nome).trim().toLowerCase()==='talhão principal - demo'))throw Error('SENSOR_CANAVIAL_IDS inclui canavial inexistente, inativo ou histórico. Revise os IDs.');
    console.log('Canaviais autorizados para simulação:',alvos.map(c=>`${c.id} - ${c.nome}`).join('; '));
    if(!['hibrido','simulado'].includes(modo)||!Number.isFinite(referencia)||referencia<=0.1||referencia>99999.9)throw Error('Configure SENSOR_MODO=hibrido ou simulado e SENSOR_ALTURA_CM válido.');
    await pool.execute('SELECT fk_canavial FROM sensor_relogio LIMIT 1');await pool.execute('SELECT fk_leitura FROM sensor_dia LIMIT 1');
    if(modo==='hibrido'){
        try{
            const {SerialPort,ReadlineParser}=require('serialport');
            const portas=await SerialPort.list();const normalizar=s=>String(s||'').toLowerCase().replace(/^0x/,'').replace(/^0+/,'');
            const caminho=process.env.SENSOR_PORTA||portas.find(p=>normalizar(p.vendorId)==='2341'&&normalizar(p.productId)==='43')?.path;
            if(!caminho)throw Error('Arduino não encontrado.');
            porta=new SerialPort({path:caminho,baudRate:9600,autoOpen:false});
            porta.on('error',e=>{amostraSerial=null;console.error('Serial:',e.message);});porta.on('close',()=>{amostraSerial=null;console.warn('Arduino desconectado; reinicie para reconectar.');});
            porta.pipe(new ReadlineParser({delimiter:'\n'})).on('data',linha=>{const distancia=interpretarSerial(linha);if(distancia!==null)amostraSerial={distancia,ts:Date.now()};});
            await new Promise((resolve,reject)=>porta.open(e=>e?reject(e):resolve()));
        }catch(e){console.warn('Arduino indisponível: somente conjuntos 100% simulados continuarão.',e.message);}
    }
    const app=express();app.get('/sensores/digital',(_,res)=>res.json(ultimas));
    servidor=app.listen(Number(process.env.SENSOR_API_PORT||3300),'127.0.0.1');servidor.on('error',e=>{console.error(e.message);process.exitCode=1;encerrar().catch(console.error);});
    timer=setTimeout(agendar,INTERVALO);
}
async function encerrar(){if(encerrando)return;encerrando=true;clearTimeout(timer);await emAndamento;if(servidor)servidor.close();if(porta?.isOpen)await new Promise(r=>porta.close(()=>r()));await pool.end();}
process.on('SIGINT',()=>encerrar().catch(console.error));process.on('SIGTERM',()=>encerrar().catch(console.error));
iniciar().catch(async e=>{console.error(e.message);process.exitCode=1;await encerrar();});
