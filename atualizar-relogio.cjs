// Insu+ | Atualiza versão híbrida sem regressão para relógio simulado.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dados = {
  "edits": {
    "dat-acqu-ino/medidas.js": [
      [
        "// Todas as medidas em centímetros. Variação de leitura, não crescimento biológico acelerado.\nconst arredondar = n => Math.round(n * 10) / 10;\nfunction alturaSimulada(random = Math.random) { return arredondar(240 + (random() - 0.5) * 4); }\nfunction interpretarSerial(linha) {\n    const primeiro = String(linha).split(';')[0].trim();\n    if (!/^\\d+(?:\\.\\d+)?$/.test(primeiro)) return null;\n    const distancia = Number(primeiro);\n    return Number.isFinite(distancia) && distancia > 0 ? distancia : null;\n}\nfunction medir(distancia, referencia) {\n    if (!Number.isFinite(distancia) || !Number.isFinite(referencia) || referencia <= 0 || referencia > 99999.9 || distancia <= 0 || distancia > referencia) return null;\n    const d = arredondar(distancia), r = arredondar(referencia);\n    if (d <= 0 || d > r) return null;\n    return { distancia: d, altura: arredondar(r - d), referencia: r };\n}\n// Crescimento acelerado para demonstração. Primeira leitura sem acréscimo.\n// A altura observada em cada captura é a base; o acumulado vem do banco.\nfunction crescer(medida, anterior, random = Math.random) {\n    const limite = arredondar(medida.referencia - 0.1);\n    const alturaAnterior = anterior ? Number(anterior.altura) : null;\n    // Não grava altura menor se uma nova calibração tornou a anterior impossível.\n    if (alturaAnterior !== null && alturaAnterior > limite) return null;\n    const incremento = anterior ? arredondar(0.1 + random() * 0.4) : 0;\n    const acumulado = Math.min(limite, arredondar(Number(anterior?.crescimentoAcumulado || 0) + incremento));\n    const altura = arredondar(Math.min(limite, Math.max(medida.altura + acumulado, alturaAnterior === null ? 0 : alturaAnterior + incremento)));\n    // A queda da captura física é registrada mesmo quando não derruba a curva simulada.\n    const alturaRealAnterior = anterior?.alturaReal == null ? null : Number(anterior.alturaReal);\n    const quedaFisica = alturaRealAnterior !== null && medida.altura < alturaRealAnterior;\n    const quedaCandidata = alturaRealAnterior === null && alturaAnterior !== null && arredondar(medida.altura + acumulado) < alturaAnterior;\n    return { altura, distancia: arredondar(medida.referencia - altura), crescimentoAcumulado: acumulado, quedaDetectada: quedaFisica || quedaCandidata };\n}\nmodule.exports = { alturaSimulada, interpretarSerial, medir, crescer };\n",
        "// Todas as medidas em centímetros. Variação de leitura, não crescimento biológico acelerado.\nconst arredondar = n => Math.round(n * 10) / 10;\nfunction alturaSimulada(random = Math.random) { return arredondar(240 + (random() - 0.5) * 4); }\nfunction interpretarSerial(linha) {\n    const primeiro = String(linha).split(';')[0].trim();\n    if (!/^\\d+(?:\\.\\d+)?$/.test(primeiro)) return null;\n    const distancia = Number(primeiro);\n    return Number.isFinite(distancia) && distancia > 0 ? distancia : null;\n}\nfunction medir(distancia, referencia) {\n    if (!Number.isFinite(distancia) || !Number.isFinite(referencia) || referencia <= 0 || referencia > 99999.9 || distancia <= 0 || distancia > referencia) return null;\n    const d = arredondar(distancia), r = arredondar(referencia);\n    if (d <= 0 || d > r) return null;\n    return { distancia: d, altura: arredondar(r - d), referencia: r };\n}\n// Incremento diário de demonstração, em cm/dia simulado. Desacelera perto da maturidade.\nfunction crescerDia(medida, anterior, random = Math.random, teto = 350) {\n    const limite = arredondar(Math.min(teto, medida.referencia - 0.1));\n    const ultima = anterior ? Number(anterior.altura) : null;\n    if (ultima !== null && ultima > medida.referencia - 0.1) return null;\n    // Históricos anteriores acima do teto não são reduzidos.\n    const maximo = Math.max(limite, ultima ?? medida.altura);\n    const base = ultima ?? Math.min(medida.altura, maximo);\n    const fator = Math.max(0.15, Math.min(1, (maximo-base)/70));\n    const incremento = anterior ? arredondar(Math.max(0.1, (0.6 + random()*1.2)*fator)) : 0;\n    const altura = arredondar(Math.min(maximo, base + incremento));\n    const realAnterior = anterior?.alturaReal == null ? null : Number(anterior.alturaReal);\n    return {altura, distancia:arredondar(medida.referencia-altura), crescimentoAcumulado:arredondar(Number(anterior?.crescimentoAcumulado||0)+altura-base), quedaDetectada:realAnterior!==null && medida.altura<realAnterior};\n}\nfunction usaArduino(colmo, modo) { return Number(colmo.padrao)===1 && modo==='hibrido'; }\nmodule.exports = {alturaSimulada, interpretarSerial, medir, crescerDia, usaArduino};\n"
      ]
    ],
    "database/01_instalar.sql": [
      [
        "-- Insu+ | Views da visão geral por tratamento (dashboard)",
        "-- Insu+ | relógio de demonstração (migração não destrutiva)\nUSE insumais;\nCREATE TABLE IF NOT EXISTS sensor_relogio (\n    fk_canavial INT PRIMARY KEY,\n    diaAtual DATETIME NOT NULL,\n    dtUltima DATETIME NOT NULL,\n    FOREIGN KEY (fk_canavial) REFERENCES canavial(id)\n);\nCREATE TABLE IF NOT EXISTS sensor_dia (\n    fk_leitura BIGINT PRIMARY KEY,\n    diaSimulado DATETIME NOT NULL,\n    FOREIGN KEY (fk_leitura) REFERENCES leitura(id)\n);\nCREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_leitura_relogio AS\nSELECT l.id, l.fk_colmo, l.distancia, l.altura,\n       COALESCE(s.diaSimulado,l.dtLeitura) AS dtLeitura,\n       l.dtLeitura AS dtReal, (s.fk_leitura IS NOT NULL) AS acelerado\nFROM leitura l LEFT JOIN sensor_dia s ON s.fk_leitura=l.id;\n\n-- Insu+ | Views da visão geral por tratamento (dashboard)"
      ],
      [
        "Instalação completa: 12 tabelas e 10 views",
        "Instalação completa: 14 tabelas e 11 views"
      ],
      [
        "       NOW() AS agora,\n       CASE WHEN m.id IS NULL THEN NOW() ELSE LEAST(NOW(), m.dtLimite) END AS referencia\nFROM vw_dash_tratamentos t\nLEFT JOIN meta m ON m.fk_amostra = t.idAmostra AND m.status = 'VIGENTE';",
        "       COALESCE(r.diaAtual,NOW()) AS agora,\n       CASE WHEN m.id IS NULL THEN COALESCE(r.diaAtual,NOW()) ELSE LEAST(COALESCE(r.diaAtual,NOW()), m.dtLimite) END AS referencia\nFROM vw_dash_tratamentos t\nLEFT JOIN meta m ON m.fk_amostra = t.idAmostra AND m.status = 'VIGENTE'\nLEFT JOIN sensor_relogio r ON r.fk_canavial=t.idCanavial AND COALESCE(m.simulado,t.modoPadrao)=1;"
      ],
      [
        "LEFT JOIN leitura l ON l.id = (",
        "LEFT JOIN vw_leitura_relogio l ON l.id = ("
      ],
      [
        "LEFT JOIN leitura l ON l.id = (",
        "LEFT JOIN vw_leitura_relogio l ON l.id = ("
      ],
      [
        "SELECT l2.id FROM leitura l2",
        "SELECT l2.id FROM vw_leitura_relogio l2"
      ],
      [
        "SELECT l2.id FROM leitura l2",
        "SELECT l2.id FROM vw_leitura_relogio l2"
      ],
      [
        "LEFT JOIN leitura b ON b.id=(SELECT l3.id FROM leitura l3",
        "LEFT JOIN vw_leitura_relogio b ON b.id=(SELECT l3.id FROM vw_leitura_relogio l3"
      ],
      [
        "FROM vw_dash_colmos c JOIN leitura l ON l.fk_colmo = c.idColmo",
        "FROM vw_dash_colmos c JOIN vw_leitura_relogio l ON l.fk_colmo = c.idColmo"
      ],
      [
        "TIMESTAMPDIFF(SECOND, l.dtLeitura, c.referencia) AS idadeSegundos",
        "CASE WHEN l.acelerado=1 THEN CASE WHEN c.referencia=(SELECT r.diaAtual FROM sensor_relogio r WHERE r.fk_canavial=c.idCanavial) THEN GREATEST(TIMESTAMPDIFF(SECOND,l.dtReal,NOW()), TIMESTAMPDIFF(SECOND,l.dtLeitura,c.referencia)/1440) ELSE TIMESTAMPDIFF(SECOND,l.dtLeitura,c.referencia)/1440 END ELSE TIMESTAMPDIFF(SECOND,l.dtLeitura,c.referencia) END AS idadeSegundos"
      ],
      [
        "MAX(TIMESTAMPDIFF(SECOND, l.dtLeitura, x.referencia))",
        "MAX(CASE WHEN l.acelerado=1 THEN CASE WHEN x.referencia=x.agora THEN GREATEST(TIMESTAMPDIFF(SECOND,l.dtReal,NOW()),TIMESTAMPDIFF(SECOND,l.dtLeitura,x.referencia)/1440) ELSE TIMESTAMPDIFF(SECOND,l.dtLeitura,x.referencia)/1440 END ELSE TIMESTAMPDIFF(SECOND,l.dtLeitura,x.referencia) END)"
      ],
      [
        "MAX(TIMESTAMPDIFF(SECOND,b.dtLeitura,x.dtInicio))",
        "MAX(TIMESTAMPDIFF(SECOND,b.dtLeitura,x.dtInicio)/IF(b.acelerado=1,1440,1))"
      ],
      [
        "UNIX_TIMESTAMP(l.dtLeitura) AS ts,\n       CASE WHEN l.acelerado",
        "UNIX_TIMESTAMP(l.dtLeitura) AS ts, UNIX_TIMESTAMP(l.dtReal) AS tsReal,\n       CASE WHEN l.acelerado"
      ]
    ],
    "dat-acqu-ino/main.js": [
      [
        "// Adaptação da Data Acquino: GabrielSilva-CCOK/Insu-_dat-acqu-ino.\nrequire('dotenv').config({path:require('node:path').join(__dirname,'..','.env')});\nconst express = require('express');\nconst { pool } = require('../src/database/config');\nconst { alturaSimulada, interpretarSerial, medir, crescer } = require('./medidas');\nconst INTERVALO = 60000;\nconst modo = (process.env.SENSOR_MODO || 'hibrido').toLowerCase();\nconst referencia = modo === 'simulado' ? 400 : Number(process.env.SENSOR_ALTURA_CM);\nconst origem = {simulado:'SIMULADO', serial:'SERIAL', hibrido:'HIBRIDO'}[modo];\nconst ultimas = [];\nlet amostraSerial = null, porta, servidor, timer;\nlet encerrando = false, emAndamento = Promise.resolve();\n\n// Um alerta aberto por tipo/colmo; resolver na dashboard permite nova ocorrência.\nasync function alertarQueda(conn, colmo, mensagem) {\n    const [abertos] = await conn.execute(\"SELECT id FROM alerta WHERE fk_colmo=? AND tipo='QUEDA_ALTURA' AND status='ABERTO' LIMIT 1\", [colmo]);\n    if (!abertos.length) await conn.execute(\"INSERT INTO alerta (fk_colmo,tipo,mensagem) VALUES (?,'QUEDA_ALTURA',?)\", [colmo,mensagem]);\n}\nasync function registrar(idCliente, medida) {\n    const conn = await pool.getConnection();\n    try {\n        await conn.beginTransaction();\n        const [grupos] = await conn.execute(`SELECT c.id AS colmo, a.id AS amostra\n          FROM sensor_demo sd JOIN colmo c ON c.id=sd.fk_colmo\n          JOIN amostra a ON a.id=c.fk_amostra JOIN canavial ca ON ca.id=a.fk_canavial\n          JOIN insumo i ON i.id=a.fk_insumo JOIN cliente cl ON cl.id=ca.fk_cliente\n          WHERE sd.fk_cliente=? AND ca.fk_cliente=sd.fk_cliente AND i.fk_cliente=sd.fk_cliente\n            AND cl.ativo=1 AND ca.ativo=1 AND i.ativo=1 AND c.ativo=1 AND c.simulado=1\n            AND a.status='EM_ANDAMENTO' FOR UPDATE`, [idCliente]);\n        if (!grupos.length) { await conn.commit(); return false; }\n        const g = grupos[0];\n        const [recentes] = await conn.execute(`SELECT id FROM leitura WHERE fk_colmo=? AND dtLeitura > DATE_SUB(NOW(), INTERVAL 60 SECOND) LIMIT 1`, [g.colmo]);\n        if (recentes.length) { await conn.commit(); return false; }\n        // Recupera a última altura gravada independentemente da origem, inclusive após reiniciar.\n        const [anteriores] = await conn.execute(`SELECT l.altura, sc.alturaReal, sc.origem, sc.crescimentoAcumulado\n          FROM leitura l LEFT JOIN sensor_demo_captura sc ON sc.fk_leitura=l.id\n          WHERE l.fk_colmo=? ORDER BY l.dtLeitura DESC,l.id DESC LIMIT 1`, [g.colmo]);\n        const anterior = anteriores[0];\n        const resultado = modo === 'serial' ? {...medida, crescimentoAcumulado:0} : crescer(medida, anterior);\n        if (!resultado) {\n            await alertarQueda(conn,g.colmo,'Calibração incompatível com a altura anterior. Leitura não gravada; confira a referência do sensor.');\n            await conn.commit(); return false;\n        }\n        if (resultado.quedaDetectada && modo === 'hibrido') {\n            await alertarQueda(conn,g.colmo,`Queda na medição física ou candidata (${medida.altura.toFixed(1)} cm). Crescimento demonstrativo preservado; confira o sensor.`);\n        }\n        await conn.execute('UPDATE colmo SET distanciaSolo=? WHERE id=?', [medida.referencia, g.colmo]);\n        const [leitura] = await conn.execute('INSERT INTO leitura (fk_colmo, distancia, altura) VALUES (?, ?, ?)', [g.colmo, resultado.distancia, resultado.altura]);\n        await conn.execute(`INSERT INTO sensor_demo_captura (fk_leitura,origem,distanciaReal,alturaReal,crescimentoAcumulado)\n          VALUES (?,?,?,?,?)`, [leitura.insertId, origem, modo==='simulado'?null:medida.distancia, modo==='simulado'?null:medida.altura, resultado.crescimentoAcumulado]);\n        await conn.execute('UPDATE sensor_demo SET ultimaOrigem=? WHERE fk_cliente=?', [origem, idCliente]);\n        // Meta inicial somente na primeira coleta; metas existentes não são alteradas.\n        const [metas] = await conn.execute('SELECT id FROM meta WHERE fk_amostra=? LIMIT 1', [g.amostra]);\n        if (!metas.length) {\n            const [usuarios] = await conn.execute(\"SELECT id FROM usuario WHERE fk_cliente=? AND ativo=1 AND perfil='ADMIN' ORDER BY id LIMIT 1\", [idCliente]);\n            const alvo = Math.min(medida.referencia, Math.max(350, resultado.altura + 10));\n            if (usuarios.length && alvo > resultado.altura) {\n                const [meta] = await conn.execute(`INSERT INTO meta (fk_amostra,fk_usuario,alturaInicial,alturaMeta,dtLimite,simulado) VALUES (?,?,?,?,DATE_ADD(NOW(), INTERVAL 30 DAY),1)`, [g.amostra, usuarios[0].id, resultado.altura, alvo]);\n                await conn.execute('INSERT INTO meta_colmo (fk_meta,fk_colmo,alturaInicial) VALUES (?,?,?)', [meta.insertId, g.colmo, resultado.altura]);\n            }\n        }\n        await conn.commit(); return resultado;\n    } catch (err) { await conn.rollback(); throw err; }\n    finally { conn.release(); }\n}\nasync function coletar() {\n    let medida;\n    if (modo === 'simulado') medida = medir(referencia - 240, referencia);\n    else {\n        const captura = amostraSerial;\n        amostraSerial = null;\n        if (!captura || Date.now() - captura.ts > 120000) { console.warn('Sem leitura serial nova.'); return; }\n        medida = medir(captura.distancia, referencia);\n    }\n    if (!medida) { console.warn('Distância incompatível com a calibração.'); return; }\n    const [clientes] = await pool.execute('SELECT fk_cliente FROM sensor_demo ORDER BY fk_cliente');\n    let gravadas = 0;\n    for (const cliente of clientes) {\n        try { const r = await registrar(cliente.fk_cliente, medida); if (r) { gravadas++; console.log('Cliente', cliente.fk_cliente, 'altura demonstrativa:', r.altura, 'crescimento acumulado:', r.crescimentoAcumulado); } }\n        catch (erro) { console.error('Falha ao persistir leitura:', erro.code || erro.message); }\n    }\n    if (gravadas) { ultimas.push(medida.distancia); if (ultimas.length > 60) ultimas.shift(); }\n    console.log(origem, 'distância:', medida.distancia, 'altura:', medida.altura, 'clientes gravados:', gravadas);\n}\nfunction agendar() {\n    if (encerrando) return;\n    emAndamento = coletar().catch(erro => console.error('Falha de coleta:', erro.code || erro.message))\n        .finally(() => { if (!encerrando) timer = setTimeout(agendar, INTERVALO); });\n}\nasync function iniciar() {\n    if (!['serial','simulado','hibrido'].includes(modo) || !Number.isFinite(referencia) || referencia <= 0 || referencia > 99999.9) throw new Error('Configure SENSOR_MODO=hibrido ou serial e SENSOR_ALTURA_CM, ou SENSOR_MODO=simulado.');\n    await pool.execute('SELECT fk_cliente FROM sensor_demo LIMIT 1');\n    await pool.execute('SELECT fk_leitura FROM sensor_demo_captura LIMIT 1');\n    if (modo !== 'simulado') {\n        const { SerialPort, ReadlineParser } = require('serialport');\n        const portas = await SerialPort.list();\n        const normalizar = s => String(s || '').toLowerCase().replace(/^0x/,'').replace(/^0+/,'');\n        const arduino = portas.find(p => normalizar(p.vendorId)==='2341' && normalizar(p.productId)==='43');\n        const caminho = process.env.SENSOR_PORTA || arduino?.path;\n        if (!caminho) throw new Error('Arduino não encontrado. Configure SENSOR_PORTA.');\n        porta = new SerialPort({path:caminho,baudRate:9600,autoOpen:false});\n        porta.on('error', err => { amostraSerial=null; console.error('Serial:', err.message); });\n        porta.on('close', () => { amostraSerial=null; console.warn('Serial desconectada; reinicie após reconectar.'); });\n        porta.pipe(new ReadlineParser({delimiter:'\\n'})).on('data', linha => {\n            const distancia = interpretarSerial(linha);\n            if (distancia !== null) amostraSerial = {distancia,ts:Date.now()};\n        });\n        await new Promise((resolve,reject) => porta.open(err => err ? reject(err) : resolve()));\n    }\n    const app = express();\n    app.get('/sensores/digital', (_,res) => res.json(ultimas));\n    servidor = app.listen(Number(process.env.SENSOR_API_PORT || 3300), '127.0.0.1', () => console.log('Data Acquino:', origem));\n    servidor.on('error', err => { console.error(err.message); process.exitCode=1; encerrar().catch(console.error); });\n    if (modo !== 'simulado') timer = setTimeout(agendar, INTERVALO); else agendar();\n}\nasync function encerrar() {\n    if (encerrando) return;\n    encerrando=true; clearTimeout(timer); await emAndamento;\n    if (servidor) servidor.close();\n    if (porta?.isOpen) await new Promise(resolve => porta.close(() => resolve()));\n    await pool.end();\n}\nprocess.on('SIGINT', () => encerrar().catch(console.error));\nprocess.on('SIGTERM', () => encerrar().catch(console.error));\niniciar().catch(async err => {console.error(err.message);process.exitCode=1;await encerrar();});\n",
        "// Data Acquino | 1 minuto real = 1 dia de cultivo demonstrativo.\nrequire('dotenv').config({path:require('node:path').join(__dirname,'..','.env')});\nconst express = require('express');\nconst {pool} = require('../src/database/config');\nconst {interpretarSerial,medir,crescerDia,usaArduino} = require('./medidas');\nconst INTERVALO=60000;\nconst modo=(process.env.SENSOR_MODO||'hibrido').toLowerCase();\nconst referencia=Number(process.env.SENSOR_ALTURA_CM||400);\nconst ultimas=[];\nlet amostraSerial=null,porta,servidor,timer,encerrando=false,emAndamento=Promise.resolve();\nasync function alertarQueda(conn,colmo,mensagem){\n    const [abertos]=await conn.execute(\"SELECT id FROM alerta WHERE fk_colmo=? AND tipo='QUEDA_ALTURA' AND status='ABERTO' LIMIT 1\",[colmo]);\n    if(!abertos.length)await conn.execute(\"INSERT INTO alerta (fk_colmo,tipo,mensagem) VALUES (?,'QUEDA_ALTURA',?)\",[colmo,mensagem]);\n}\nasync function registrarCanavial(id,captura){\n    const conn=await pool.getConnection();\n    try{\n        await conn.beginTransaction();\n        const [can]=await conn.execute('SELECT ca.id,ca.fk_cliente,ca.metaAltura FROM canavial ca JOIN cliente cl ON cl.id=ca.fk_cliente WHERE ca.id=? AND ca.ativo=1 AND cl.ativo=1 FOR UPDATE',[id]);\n        if(!can.length){await conn.commit();return 0;}\n        const [relogios]=await conn.execute('SELECT diaAtual, TIMESTAMPDIFF(SECOND,dtUltima,NOW()) AS segundos FROM sensor_relogio WHERE fk_canavial=? FOR UPDATE',[id]);\n        if(relogios.length && Number(relogios[0].segundos)<60){await conn.commit();return 0;}\n        const [grupos]=await conn.execute(`SELECT c.id AS colmo,c.distanciaSolo,a.id AS amostra,(sd.fk_colmo IS NOT NULL) AS padrao\n          FROM colmo c JOIN amostra a ON a.id=c.fk_amostra JOIN canavial ca ON ca.id=a.fk_canavial\n          LEFT JOIN insumo i ON i.id=a.fk_insumo LEFT JOIN sensor_demo sd ON sd.fk_colmo=c.id AND sd.fk_cliente=ca.fk_cliente\n          WHERE ca.id=? AND c.ativo=1 AND c.simulado=1 AND a.status='EM_ANDAMENTO'\n            AND (a.fk_insumo IS NULL OR (i.ativo=1 AND i.fk_cliente=ca.fk_cliente)) ORDER BY c.id FOR UPDATE`,[id]);\n        const preparados=[];\n        for(const g of grupos){\n            const fisico=usaArduino(g,modo);\n            // Somente o primeiro conjunto reservado do cliente usa Arduino. Os demais não dependem da serial.\n            if(fisico && !captura)continue;\n            const ref=fisico?referencia:Number(g.distanciaSolo);\n            const [anteriores]=await conn.execute(`SELECT l.altura,sc.alturaReal,sc.crescimentoAcumulado FROM leitura l\n                LEFT JOIN sensor_demo_captura sc ON sc.fk_leitura=l.id WHERE l.fk_colmo=? ORDER BY l.dtLeitura DESC,l.id DESC LIMIT 1`,[g.colmo]);\n            const anterior=anteriores[0];\n            // Canas simuladas começam em 120 cm (ou menor, respeitando a referência).\n            const inicial=Math.min(110+Math.random()*20,ref-0.1);\n            const medida=fisico?medir(captura.distancia,ref):medir(ref-inicial,ref);\n            if(!medida){if(fisico)await alertarQueda(conn,g.colmo,'Captura fora da calibração; leitura não gravada.');continue;}\n            const resultado=crescerDia(medida,anterior,Math.random,350);\n            if(!resultado){if(fisico)await alertarQueda(conn,g.colmo,'Calibração incompatível com altura anterior; leitura não gravada.');continue;}\n            if(fisico && resultado.quedaDetectada)await alertarQueda(conn,g.colmo,`Queda na altura física (${medida.altura} cm); crescimento demonstrativo preservado.`);\n            preparados.push({g,fisico,medida,resultado});\n        }\n        if(!preparados.length){await conn.commit();return 0;}\n        // Relógio avança uma vez por rodada bem-sucedida, não por colmo; não avança desligado.\n        await conn.execute(`INSERT INTO sensor_relogio (fk_canavial,diaAtual,dtUltima) VALUES (?,NOW(),NOW())\n            ON DUPLICATE KEY UPDATE diaAtual=DATE_ADD(diaAtual,INTERVAL 1 DAY),dtUltima=NOW()`,[id]);\n        for(const {g,fisico,medida,resultado} of preparados){\n            const origem=fisico?'HIBRIDO':'SIMULADO';\n            if(fisico)await conn.execute('UPDATE colmo SET distanciaSolo=? WHERE id=?',[medida.referencia,g.colmo]);\n            const [leitura]=await conn.execute('INSERT INTO leitura (fk_colmo,distancia,altura) VALUES (?,?,?)',[g.colmo,resultado.distancia,resultado.altura]);\n            await conn.execute('INSERT INTO sensor_dia (fk_leitura,diaSimulado) SELECT ?,diaAtual FROM sensor_relogio WHERE fk_canavial=?',[leitura.insertId,id]);\n            await conn.execute('INSERT INTO sensor_demo_captura (fk_leitura,origem,distanciaReal,alturaReal,crescimentoAcumulado) VALUES (?,?,?,?,?)',[leitura.insertId,origem,fisico?medida.distancia:null,fisico?medida.altura:null,resultado.crescimentoAcumulado]);\n            if(g.padrao)await conn.execute('UPDATE sensor_demo SET ultimaOrigem=? WHERE fk_colmo=?',[origem,g.colmo]);\n        }\n        // Meta inicial automática apenas do conjunto reservado, com prazo virtual de 30 dias.\n        for(const {g,medida,resultado} of preparados.filter(x=>Number(x.g.padrao)===1)){\n            const [metas]=await conn.execute('SELECT id FROM meta WHERE fk_amostra=? LIMIT 1',[g.amostra]);\n            if(metas.length)continue;\n            const [usuarios]=await conn.execute(\"SELECT id FROM usuario WHERE fk_cliente=? AND ativo=1 AND perfil='ADMIN' ORDER BY id LIMIT 1\",[can[0].fk_cliente]);\n            const alvo=Math.min(350,medida.referencia-0.1);\n            if(usuarios.length && alvo>resultado.altura){\n                const [meta]=await conn.execute(`INSERT INTO meta (fk_amostra,fk_usuario,alturaInicial,alturaMeta,dtInicio,dtLimite,simulado)\n                    SELECT ?,?,?,?,diaAtual,DATE_ADD(diaAtual,INTERVAL 30 DAY),1 FROM sensor_relogio WHERE fk_canavial=?`,[g.amostra,usuarios[0].id,resultado.altura,alvo,id]);\n                await conn.execute('INSERT INTO meta_colmo (fk_meta,fk_colmo,alturaInicial) VALUES (?,?,?)',[meta.insertId,g.colmo,resultado.altura]);\n            }\n        }\n        await conn.commit();return preparados.length;\n    }catch(e){await conn.rollback();throw e;}finally{conn.release();}\n}\nasync function coletar(){\n    const captura=amostraSerial && Date.now()-amostraSerial.ts<=120000?amostraSerial:null;amostraSerial=null;\n    const [canaviais]=await pool.execute(`SELECT DISTINCT ca.id FROM canavial ca JOIN amostra a ON a.fk_canavial=ca.id JOIN colmo c ON c.fk_amostra=a.id WHERE ca.ativo=1 AND c.ativo=1 AND c.simulado=1 ORDER BY ca.id`);\n    let total=0;\n    for(const c of canaviais){try{total+=await registrarCanavial(c.id,captura);}catch(e){console.error('Falha no canavial',c.id,e.code||e.message);}}\n    if(captura){ultimas.push(captura.distancia);if(ultimas.length>60)ultimas.shift();}\n    console.log('Rodada de coleta:',total,'colmos; Arduino:',captura?'captura recebida':'sem captura nova');\n}\nfunction agendar(){if(encerrando)return;emAndamento=coletar().catch(e=>console.error(e.message)).finally(()=>{if(!encerrando)timer=setTimeout(agendar,INTERVALO);});}\nasync function iniciar(){\n    if(!['hibrido','simulado'].includes(modo)||!Number.isFinite(referencia)||referencia<=0.1||referencia>99999.9)throw Error('Configure SENSOR_MODO=hibrido ou simulado e SENSOR_ALTURA_CM válido.');\n    await pool.execute('SELECT fk_canavial FROM sensor_relogio LIMIT 1');await pool.execute('SELECT fk_leitura FROM sensor_dia LIMIT 1');\n    if(modo==='hibrido'){\n        try{\n            const {SerialPort,ReadlineParser}=require('serialport');\n            const portas=await SerialPort.list();const normalizar=s=>String(s||'').toLowerCase().replace(/^0x/,'').replace(/^0+/,'');\n            const caminho=process.env.SENSOR_PORTA||portas.find(p=>normalizar(p.vendorId)==='2341'&&normalizar(p.productId)==='43')?.path;\n            if(!caminho)throw Error('Arduino não encontrado.');\n            porta=new SerialPort({path:caminho,baudRate:9600,autoOpen:false});\n            porta.on('error',e=>{amostraSerial=null;console.error('Serial:',e.message);});porta.on('close',()=>{amostraSerial=null;console.warn('Arduino desconectado; reinicie para reconectar.');});\n            porta.pipe(new ReadlineParser({delimiter:'\\n'})).on('data',linha=>{const distancia=interpretarSerial(linha);if(distancia!==null)amostraSerial={distancia,ts:Date.now()};});\n            await new Promise((resolve,reject)=>porta.open(e=>e?reject(e):resolve()));\n        }catch(e){console.warn('Arduino indisponível: somente conjuntos 100% simulados continuarão.',e.message);}\n    }\n    const app=express();app.get('/sensores/digital',(_,res)=>res.json(ultimas));\n    servidor=app.listen(Number(process.env.SENSOR_API_PORT||3300),'127.0.0.1');servidor.on('error',e=>{console.error(e.message);process.exitCode=1;encerrar().catch(console.error);});\n    timer=setTimeout(agendar,INTERVALO);\n}\nasync function encerrar(){if(encerrando)return;encerrando=true;clearTimeout(timer);await emAndamento;if(servidor)servidor.close();if(porta?.isOpen)await new Promise(r=>porta.close(()=>r()));await pool.end();}\nprocess.on('SIGINT',()=>encerrar().catch(console.error));process.on('SIGTERM',()=>encerrar().catch(console.error));\niniciar().catch(async e=>{console.error(e.message);process.exitCode=1;await encerrar();});\n"
      ]
    ],
    "src/controllers/gerenciamentoController.js": [
      [
        "bool01(corpo.simulado ?? 0)",
        "1 // todo novo colmo não reservado é 100% simulado"
      ],
      [
        "decimalPositivaUmaCasa(corpo.distanciaSolo),\n          1 // todo novo colmo não reservado é 100% simulado",
        "400, // referência virtual fixa para novos colmos simulados\n          1 // todo novo colmo não reservado é 100% simulado"
      ]
    ],
    "public/dashboard/js/gerenciamento-final.js": [
      [
        "modo:[{id:0,nome:'Físico'},{id:1,nome:'Simulado'}]",
        "modo:[{id:1,nome:'Simulado (1 minuto = 1 dia)'}]"
      ],
      [
        "['distanciaSolo','Distância ao solo (cm)','number'],",
        ""
      ]
    ],
    "src/controllers/metaController.js": [
      [
        "async function obterTimestampAgoraBanco(consultar) {\n  const linhas = await consultar('SELECT UNIX_TIMESTAMP(NOW()) AS agora');",
        "async function obterTimestampAgoraBanco(consultar, idAmostra, simulado) {\n  const linhas = await consultar(`SELECT UNIX_TIMESTAMP(COALESCE(r.diaAtual,NOW())) AS agora\n     FROM amostra a LEFT JOIN sensor_relogio r ON r.fk_canavial=a.fk_canavial AND ?=1 WHERE a.id=?`, [simulado,idAmostra]);"
      ],
      [
        "    const agora = await obterTimestampAgoraBanco(q);",
        "    const simulado = await detectarModoSimulado(q, amostra.id);\n    const agora = await obterTimestampAgoraBanco(q, amostra.id, simulado);"
      ],
      [
        "    const simulado = await detectarModoSimulado(q, amostra.id);\n    const colmos = await buscarUltimasLeituras",
        "    const colmos = await buscarUltimasLeituras"
      ],
      [
        "FROM colmo c\n     LEFT JOIN leitura l ON l.id = (\n       SELECT l2.id FROM leitura l2",
        "FROM colmo c\n     LEFT JOIN vw_leitura_relogio l ON l.id = (\n       SELECT l2.id FROM vw_leitura_relogio l2"
      ],
      [
        "UNIX_TIMESTAMP(l.dtLeitura) AS ts, c.ativo",
        "UNIX_TIMESTAMP(l.dtLeitura) AS ts, c.ativo, CASE WHEN l.acelerado=1 THEN TIMESTAMPDIFF(SECOND,l.dtReal,NOW()) ELSE NULL END AS idadeSegundos"
      ],
      [
        "      ts >= timestampRef - SILENCIO &&",
        "      (linha.idadeSegundos == null ? ts >= timestampRef - SILENCIO : Number(linha.idadeSegundos) >= 0 && Number(linha.idadeSegundos) <= SILENCIO) &&"
      ],
      [
        "SELECT idColmo AS id, altura, ts FROM vw_dash_ultimas_leituras",
        "SELECT idColmo AS id, altura, ts, idadeSegundos FROM vw_dash_ultimas_leituras"
      ],
      [
        "              DATE_FORMAT(dtLimite, '%Y-%m-%d') AS dataLimite,",
        "              DATE_FORMAT(dtLimite, '%Y-%m-%d') AS dataLimite,\n              (SELECT UNIX_TIMESTAMP(r.diaAtual) FROM sensor_relogio r WHERE r.fk_canavial=vw_dash_kpis.idCanavial AND vw_dash_kpis.simulado=1) AS diaVirtual,"
      ],
      [
        "SELECT idColmo AS id, altura, ts, idadeSegundos FROM vw_dash_ultimas_leituras",
        "SELECT idColmo AS id, altura, ts, tsReal, idadeSegundos FROM vw_dash_ultimas_leituras"
      ],
      [
        "// Série intradiária separada da série diária: não altera os cálculos agronômicos.",
        "// Série de capturas com data virtual e data física, independente do prazo da meta."
      ],
      [
        "SELECT UNIX_TIMESTAMP(l.dtLeitura) AS ts, l.altura, l.distancia, sc.alturaReal, sc.origem, sc.crescimentoAcumulado",
        "SELECT UNIX_TIMESTAMP(l.dtLeitura) AS ts, UNIX_TIMESTAMP(l.dtReal) AS tsReal, TIMESTAMPDIFF(SECOND,l.dtReal,NOW()) AS idadeReal, l.altura, l.distancia, sc.alturaReal, sc.origem, sc.crescimentoAcumulado"
      ],
      [
        "JOIN leitura l ON l.fk_colmo=c.id\n       LEFT JOIN sensor_demo_captura",
        "JOIN vw_leitura_relogio l ON l.fk_colmo=c.id\n       LEFT JOIN sensor_demo_captura"
      ],
      [
        "ts: Number(l.ts), altura: Number(l.altura), distancia: Number(l.distancia), alturaReal:",
        "ts: Number(l.ts), tsReal: paraNumeroOuNulo(l.tsReal), idadeReal: paraNumeroOuNulo(l.idadeReal), altura: Number(l.altura), distancia: Number(l.distancia), alturaReal:"
      ],
      [
        "const alturaSensorAtual = ultimaSensor && agora - ultimaSensor.ts <= SILENCIO ? ultimaSensor.altura : null;",
        "const alturaSensorAtual = ultimaSensor && (ultimaSensor.idadeReal ?? (agora-ultimaSensor.ts)) <= SILENCIO ? ultimaSensor.altura : null;"
      ],
      [
        "      sensorDemo: Boolean(kpis.sensorDemoColmo),",
        "      acelerado: kpis.diaVirtual != null,\n      diaVirtual: paraNumeroOuNulo(kpis.diaVirtual),\n      ultimaLeituraReal: colmos.some(c=>c.tsReal!=null) ? Math.max(...colmos.filter(c=>c.tsReal!=null).map(c=>Number(c.tsReal))) : null,\n      sensorDemo: Boolean(kpis.sensorDemoColmo),"
      ]
    ],
    "src/controllers/analiseController.js": [
      [
        "JOIN leitura l ON l.fk_colmo = c.id\n         WHERE l.dtLeitura >= ? AND l.dtLeitura <= NOW()",
        "JOIN vw_leitura_relogio l ON l.fk_colmo = c.id\n         WHERE l.dtLeitura >= ? AND l.dtLeitura <= COALESCE((SELECT r.diaAtual FROM sensor_relogio r JOIN amostra a ON a.fk_canavial=r.fk_canavial WHERE a.id=c.idAmostra AND l.acelerado=1),NOW())"
      ],
      [
        "TIMESTAMPDIFF(SECOND, l.dtLeitura, NOW()) AS idade",
        "TIMESTAMPDIFF(SECOND, l.dtReal, NOW()) AS idade"
      ],
      [
        "LEFT JOIN leitura l ON l.id = (\n         SELECT l2.id FROM leitura l2\n         WHERE l2.fk_colmo = c.id AND l2.dtLeitura BETWEEN t.dtCicloInit AND NOW()",
        "LEFT JOIN vw_leitura_relogio l ON l.id = (\n         SELECT l2.id FROM vw_leitura_relogio l2\n         WHERE l2.fk_colmo = c.id AND l2.dtLeitura BETWEEN t.dtCicloInit AND COALESCE((SELECT r.diaAtual FROM sensor_relogio r WHERE r.fk_canavial=t.idCanavial AND t.modoPadrao=1),NOW())"
      ]
    ],
    "src/controllers/dashboardController.js": [
      [
        "FROM leitura l\n            JOIN colmo c ON c.id = l.fk_colmo",
        "FROM vw_leitura_relogio l\n            JOIN colmo c ON c.id = l.fk_colmo"
      ]
    ],
    "tests/sensorDemo.test.js": [
      [
        "const {test}=require('node:test');\nconst assert=require('node:assert/strict');\nconst {alturaSimulada,interpretarSerial,medir,crescer}=require('../dat-acqu-ino/medidas');\nconst {provisionar}=require('../src/models/sensorDemoModel');\ntest('simulação varia perto de 240 cm',()=>{\n    assert.equal(alturaSimulada(()=>0),238);\n    assert.equal(alturaSimulada(()=>0.5),240);\n    assert.equal(alturaSimulada(()=>0.999),242);\n    assert.deepEqual(medir(160,400),{distancia:160,altura:240,referencia:400});\n});\ntest('serial valida formato e calibração',()=>{\n    assert.equal(interpretarSerial('160.2;0\\r'),160.2);\n    for(const v of ['','-2','0','abc','12abc'])assert.equal(interpretarSerial(v),null);\n    assert.equal(medir(401,400),null);\n    assert.equal(medir(0,400),null);\n    assert.equal(medir(160.2,400).altura,239.8);\n});\ntest('provisionamento vinculado e idempotente',async()=>{\n    const chamadas=[];let existe=false;\n    const conn={execute:async(sql,params)=>{\n        chamadas.push([sql,params]);\n        if(sql.startsWith('SELECT id FROM cliente'))return [[{id:9}]];\n        if(sql.startsWith('SELECT fk_colmo'))return [existe?[{fk_colmo:44}]:[]];\n        if(sql.includes('INSERT INTO canavial'))return [{insertId:11}];\n        if(sql.includes('INSERT INTO insumo'))return [{insertId:22}];\n        if(sql.includes('INSERT INTO amostra'))return [{insertId:33}];\n        if(sql.includes('INSERT INTO colmo'))return [{insertId:44}];\n        existe=true;return [{affectedRows:1}];\n    }};\n    assert.equal(await provisionar(conn,9),44);\n    assert.deepEqual(chamadas[4][1].slice(0,2),[11,22]);\n    assert.deepEqual(chamadas[6][1],[9,44]);\n    const antes=chamadas.length;assert.equal(await provisionar(conn,9),44);assert.equal(chamadas.length-antes,2);\n});\n\ntest('crescimento híbrido acumulado, com sensor estático e reinício', () => {\n    const m = medir(160,400);\n    const a = crescer(m,null,()=>0.5);\n    const b = crescer(m,a,()=>0.5);\n    const c = crescer(m,b,()=>0.99);\n    assert.deepEqual(a,{altura:240,distancia:160,crescimentoAcumulado:0,quedaDetectada:false});\n    assert.equal(b.altura,240.3);\n    assert.equal(c.altura,240.8);\n    assert.equal(c.crescimentoAcumulado,0.8);\n    assert.equal(crescer(m,{altura:399.9,crescimentoAcumulado:159.9},()=>0.99).altura,399.9);\n});\n\ntest('queda física não reduz a altura demonstrativa e sinaliza alerta',()=>{\n    const anterior={altura:241,alturaReal:240,crescimentoAcumulado:1};\n    const r=crescer(medir(165,400),anterior,()=>0.5);\n    assert.equal(r.altura,241.3);\n    assert.equal(r.quedaDetectada,true);\n    assert.equal(r.distancia,158.7);\n    const pequena=crescer(medir(160.1,400),anterior,()=>0.99);\n    assert.equal(pequena.quedaDetectada,true);\n    assert.ok(pequena.altura>=anterior.altura);\n});\ntest('limite físico preserva série e rejeita calibração incompatível',()=>{\n    const anterior={altura:399.9,alturaReal:240,crescimentoAcumulado:160};\n    assert.equal(crescer(medir(160,400),anterior,()=>0.99).altura,399.9);\n    assert.equal(crescer(medir(100,300),anterior,()=>0.99),null);\n});\ntest('sequência de 1000 capturas variadas não regride',()=>{\n    let anterior=null;\n    for(let i=0;i<1000;i++){\n        const medida=medir(160+Math.sin(i)*5,400);\n        const r=crescer(medida,anterior,()=>((i*17)%100)/100);\n        assert.ok(r.altura<=399.9);\n        if(anterior) assert.ok(r.altura>=anterior.altura);\n        anterior={...r,alturaReal:medida.altura};\n    }\n});\n",
        "const {test}=require('node:test');\nconst assert=require('node:assert/strict');\nconst {alturaSimulada,interpretarSerial,medir,crescerDia,usaArduino}=require('../dat-acqu-ino/medidas');\nconst {provisionar}=require('../src/models/sensorDemoModel');\ntest('simulação varia perto de 240 cm',()=>{\n    assert.equal(alturaSimulada(()=>0),238);\n    assert.equal(alturaSimulada(()=>0.5),240);\n    assert.equal(alturaSimulada(()=>0.999),242);\n    assert.deepEqual(medir(160,400),{distancia:160,altura:240,referencia:400});\n});\ntest('serial valida formato e calibração',()=>{\n    assert.equal(interpretarSerial('160.2;0\\r'),160.2);\n    for(const v of ['','-2','0','abc','12abc'])assert.equal(interpretarSerial(v),null);\n    assert.equal(medir(401,400),null);\n    assert.equal(medir(0,400),null);\n    assert.equal(medir(160.2,400).altura,239.8);\n});\ntest('provisionamento vinculado e idempotente',async()=>{\n    const chamadas=[];let existe=false;\n    const conn={execute:async(sql,params)=>{\n        chamadas.push([sql,params]);\n        if(sql.startsWith('SELECT id FROM cliente'))return [[{id:9}]];\n        if(sql.startsWith('SELECT fk_colmo'))return [existe?[{fk_colmo:44}]:[]];\n        if(sql.includes('INSERT INTO canavial'))return [{insertId:11}];\n        if(sql.includes('INSERT INTO insumo'))return [{insertId:22}];\n        if(sql.includes('INSERT INTO amostra'))return [{insertId:33}];\n        if(sql.includes('INSERT INTO colmo'))return [{insertId:44}];\n        existe=true;return [{affectedRows:1}];\n    }};\n    assert.equal(await provisionar(conn,9),44);\n    assert.deepEqual(chamadas[4][1].slice(0,2),[11,22]);\n    assert.deepEqual(chamadas[6][1],[9,44]);\n    const antes=chamadas.length;assert.equal(await provisionar(conn,9),44);assert.equal(chamadas.length-antes,2);\n});\n\ntest('dia simulado: sensor estático e incremento diário plausível',()=>{\n const m=medir(160,400);const a=crescerDia(m,null,()=>0.5);const b=crescerDia(m,a,()=>0.5);\n assert.equal(a.altura,240);assert.equal(b.altura,241.2);assert.equal(b.crescimentoAcumulado,1.2);\n});\ntest('apenas conjunto reservado usa Arduino',()=>{\n assert.equal(usaArduino({padrao:1},'hibrido'),true);assert.equal(usaArduino({padrao:0},'hibrido'),false);assert.equal(usaArduino({padrao:1},'simulado'),false);\n});\ntest('queda física gera alerta e não afeta crescimento',()=>{\n const a={altura:241,alturaReal:240,crescimentoAcumulado:1};const b=crescerDia(medir(165,400),a,()=>0.5);\n assert.equal(b.altura,242.2);assert.equal(b.quedaDetectada,true);\n});\ntest('1000 dias: sem regressão, teto realista, incremento de até 1,8 cm/dia',()=>{\n let a=null;for(let i=0;i<1000;i++){const m=medir(160+Math.sin(i)*5,400);const b=crescerDia(m,a,()=>((i*17)%100)/100);assert.ok(b.altura<=350);if(a){assert.ok(b.altura>=a.altura);assert.ok(b.altura-a.altura<=1.800001);}a={...b,alturaReal:m.altura};}assert.equal(a.altura,350);\n});\ntest('calibração incompatível não grava altura menor',()=>{\n assert.equal(crescerDia(medir(100,300),{altura:320},()=>0.5),null);\n});\n"
      ]
    ],
    "dat-acqu-ino/README.md": [
      [
        "# Data Acquino — crescimento demonstrativo\n\nAdaptação de https://github.com/GabrielSilva-CCOK/Insu-_dat-acqu-ino. Use o .env da raiz do Insu+ e o mesmo MySQL.\n\n## Modo híbrido (padrão para a apresentação)\n\n```env\nSENSOR_MODO=hibrido\nSENSOR_PORTA=COM3\nSENSOR_ALTURA_CM=400\nSENSOR_API_PORT=3300\n```\n\nCOM3 e 400 cm são exemplos; ajuste para seu equipamento. A referência é a distância vertical entre sensor e solo, em cm. O Arduino transmite distância em cm a 9600 baud, primeiro campo de cada linha. Feche o monitor serial antes de iniciar. A cada minuto, a Data Acquino exige uma nova captura válida. Sem ela, não há leitura simulada. A primeira leitura define a altura real inicial; a cada leitura posterior acrescenta de 0,1 a 0,5 cm ao crescimento acumulado usando Math.random(). A altura demonstrativa combina a altura física atual com o crescimento acumulado e nunca fica abaixo da última altura gravada: avança pelo menos o incremento sorteado enquanto houver espaço até o limite da referência menos 0,1 cm. Ao atingir esse limite, estabiliza. Se a calibração ficar abaixo da altura anterior, a nova leitura é recusada. Uma queda na captura física ou na altura candidata gera QUEDA_ALTURA na tabela alerta; há no máximo um alerta aberto deste tipo por colmo, resolvível na dashboard. Não é crescimento biológico real: a escala é acelerada exclusivamente para demonstração. Não altere modo ou calibração durante o experimento. O modo serial puro continua gravando a medição física sem correção; para garantir a curva demonstrativa não decrescente, use somente o modo híbrido ou simulado no conjunto de demonstração.\n\nO banco grava em leitura a altura e distância demonstrativas coerentes; sensor_demo_captura guarda a distância e altura física original, origem e crescimento acumulado. Os KPIs usam a altura demonstrativa. O gráfico de evolução possui visão por minuto (altura demonstrativa e física) e visão original da meta (observado, planejado, meta e projeção quando disponível). O gráfico de ritmo alterna entre cm/min observados e o cm/dia original; não transforma um minuto de demonstração em crescimento diário. O estado acumulado persiste ao reiniciar o serviço. Uma captura é replicada para conjuntos padrão de demonstração ativos, nunca para colmos de produção. As contas não compartilham registros. O ritmo diário mantém a exigência de tempo suficiente; não extrapolamos minutos para dias.\n\nOutros modos: SENSOR_MODO=serial (sem crescimento artificial), SENSOR_MODO=simulado (sem Arduino, base 240 cm e crescimento acumulado). Ambos são explicitamente demonstrativos. Se mudar de modo, a série histórica pode misturar origens; prefira uma conta de teste nova.\n\n## Executar\n\n1. Na VM, execute database/05_sensor_demo.sql (ou 06_sensor_crescimento.sql se já aplicou a versão anterior de 05).\n2. Na raiz: npm install e npm install --prefix dat-acqu-ino.\n3. Inicie o site com npm start. Em outro terminal, npm start --prefix dat-acqu-ino.\n4. Cadastre uma empresa; para uma conta antiga, use node scripts/provisionar-sensor-demo.js ID_CLIENTE.\n5. Confira a dashboard. O primeiro registro híbrido ocorre depois de um minuto. O endpoint local /sensores/digital fornece até 60 distâncias de captura; a dashboard consulta o MySQL.\n\n```sql\nSELECT l.dtLeitura, l.fk_colmo, sc.origem, sc.distanciaReal, sc.alturaReal,\n       sc.crescimentoAcumulado, l.altura AS alturaDemonstrativa\nFROM leitura l JOIN sensor_demo_captura sc ON sc.fk_leitura=l.id\nORDER BY l.dtLeitura DESC, l.id DESC LIMIT 20;\n```\n\nPare com Ctrl+C. O serviço precisa permanecer ativo e conectado à VM. Se a serial desconectar, reconecte e reinicie.\n",
        "# Data Acquino — demonstração com relógio acelerado\n\nO conjunto reservado de cada cliente é o único que usa Arduino (SENSOR_MODO=hibrido). Outros colmos cadastrados pela tela são simulados e crescem mesmo sem Arduino. O modo simulado permite testar também o reservado sem hardware. Colmos físicos antigos (simulado=0) são preservados e não recebem dados inventados. O conjunto reservado é protegido; outros canaviais, insumos, amostras e colmos são cadastrados em Gerenciamento.\n\nCada rodada acontece após 60 segundos e registra um dia virtual por canavial que tiver leituras novas. A data física permanece em leitura.dtLeitura; sensor_dia guarda a data do cultivo simulado e sensor_relogio guarda o relógio persistente. Não avança durante desligamento. A primeira rodada corresponde ao dia inicial; 2 rodadas equivalem a 1 dia decorrido. O relógio é compartilhado por todos os colmos simulados de um canavial, permitindo comparação em datas comuns. Sem captura válida o conjunto reservado não insere leituras; os outros continuam.\n\nA primeira altura híbrida é baseada na leitura física; depois o Math.random acrescenta entre 0,6 e 1,8 cm por dia simulado na fase de crescimento, com desaceleração próxima ao teto de 350 cm (ou limite do sensor), sem regressão. Simulados começam entre 110 e 130 cm, ou abaixo se a referência física cadastrada for menor. Queda física gera QUEDA_ALTURA sem diminuir a altura demonstrativa. Referência incompatível recusa a leitura. Históricos anteriores acima de 350 cm não são reduzidos.\n\nTaxa ilustrativa de crescimento baseada em estudos de cana (https://doi.org/10.1590/0103-8478cr20190408), não previsão agronômica nem resultado de eficácia dos insumos. A escala acelerada é explicitamente demonstrativa.\n\nInstalação: execute a migração database/07_relogio_simulado.sql gerada pelo aplicador após 05/06 conforme sua versão. Execute npm install e npm install --prefix dat-acqu-ino. Configure SENSOR_MODO=hibrido, SENSOR_PORTA=COM3, SENSOR_ALTURA_CM=400 no .env da raiz (valores de exemplo, calibre de verdade). Em dois terminais execute npm start e npm start --prefix dat-acqu-ino. Para validar: npm test. Se a serial desconectar, reinicie o coletor para reconectar. Não publique .env.\n"
      ]
    ],
    "public/dashboard/js/metas.js": [
      [
        "$('badge-demo').hidden = !p.simulado; texto('badge-demo', p.sensorDemo ? (p.sensorOrigem === 'HIBRIDO' ? 'Arduino físico + crescimento simulado' : p.sensorOrigem === 'SERIAL' ? 'Demonstração · Arduino físico' : p.sensorOrigem === 'SIMULADO' ? 'Demonstração · Math.random()' : 'Demonstração · aguardando coleta') : 'Dados de demonstração');",
        "$('badge-demo').hidden = !p.simulado; texto('badge-demo', p.sensorDemo ? (p.sensorOrigem === 'HIBRIDO' ? 'Arduino físico + crescimento simulado' : p.sensorOrigem === 'SERIAL' ? 'Demonstração · Arduino físico' : p.sensorOrigem === 'SIMULADO' ? 'Demonstração · Math.random()' : 'Demonstração · aguardando coleta') : 'Dados de demonstração'); if(p.acelerado) $('badge-demo').textContent += ' · 1 min real = 1 dia simulado';"
      ],
      [
        "new Date(p.ultimaLeitura*1000).toLocaleString('pt-BR')",
        "new Date((p.ultimaLeituraReal ?? p.ultimaLeitura)*1000).toLocaleString('pt-BR')"
      ],
      [
        "let visaoSensorMinuto = true;",
        "let visaoSensorMinuto = false;"
      ],
      [
        "'Ver leituras por minuto'",
        "'Ver capturas por dia simulado'"
      ],
      [
        "'Evolução da altura por minuto'",
        "'Evolução por dia simulado'"
      ],
      [
        "(v.ts-base)/60",
        "(v.ts-base)/86400"
      ],
      [
        "(v.ts-base)/60",
        "(v.ts-base)/86400"
      ],
      [
        "(v.ts-base)/60",
        "(v.ts-base)/86400"
      ],
      [
        "(v.ts-anterior.ts)/60",
        "(v.ts-anterior.ts)/86400"
      ],
      [
        "'Minutos desde a primeira leitura exibida'",
        "'Dias simulados desde a primeira leitura'"
      ],
      [
        "'Minutos desde a primeira leitura exibida'",
        "'Dias simulados desde a primeira leitura'"
      ],
      [
        "'Ritmo de crescimento por minuto'",
        "'Ritmo por dia simulado'"
      ],
      [
        "'Variação demonstrativa em cm/min entre capturas'",
        "'Crescimento em cm/dia simulado entre capturas'"
      ],
      [
        "text:'cm/min'",
        "text:'cm/dia simulado'"
      ],
      [
        "'Taxa demonstrativa por minuto; não equivale ao crescimento biológico diário.'",
        "'Uma coleta por minuto equivale a um dia simulado; não representa crescimento em tempo real.'"
      ],
      [
        "if(p.meta&&p.referencia>=p.meta.limite)",
        "if(p.acelerado && p.diaVirtual!=null) $('meta-contexto-texto').textContent+=' · Data do cultivo simulado: '+new Date(p.diaVirtual*1000).toLocaleDateString('pt-BR'); if(p.meta&&p.referencia>=p.meta.limite)"
      ],
      [
        "'Aguardando 24 h e leituras válidas'",
        "(p.acelerado ? 'Aguardando um dia simulado (1 min) e leituras válidas' : 'Aguardando 24 h e leituras válidas')"
      ]
    ],
    "README.md": [
      [
        "12 tabelas: cliente, usuario, canavial, insumo, amostra, colmo, leitura, alerta, meta, meta_colmo sensor_demo e sensor_demo_captura. Bancos existentes: execute `database/05_sensor_demo.sql` antes de iniciar a nova versão.",
        "14 tabelas: as 12 anteriores mais sensor_relogio e sensor_dia. Para bancos existentes, execute as migrações pendentes 05/06 e a nova 07_relogio_simulado.sql. O relógio usa 1 minuto real por dia de cultivo simulado."
      ],
      [
        "A coleta automática demonstrativa é feita pela Data Acquino, com Arduino físico e crescimento acelerado identificado, ou outros modos de teste.",
        "A coleta automática demonstrativa é feita pela Data Acquino. Apenas o conjunto reservado usa Arduino no modo híbrido; os demais colmos novos são simulados. Uma coleta por minuto equivale a um dia de cultivo simulado."
      ]
    ],
    "database/LEIA-ME.md": [
      [
        "O arquivo único cria as 12 tabelas e as 10 views. Para um banco existente, execute `mysql -u root -p < database/05_sensor_demo.sql` antes de atualizar a aplicação.",
        "O arquivo único cria 14 tabelas e 11 views. Para um banco existente, execute as migrações pendentes 05/06 e 07_relogio_simulado.sql. A data física permanece em leitura.dtLeitura; a data virtual está em sensor_dia."
      ]
    ]
  },
  "ddl": "-- Insu+ | relógio de demonstração (migração não destrutiva)\nUSE insumais;\nCREATE TABLE IF NOT EXISTS sensor_relogio (\n    fk_canavial INT PRIMARY KEY,\n    diaAtual DATETIME NOT NULL,\n    dtUltima DATETIME NOT NULL,\n    FOREIGN KEY (fk_canavial) REFERENCES canavial(id)\n);\nCREATE TABLE IF NOT EXISTS sensor_dia (\n    fk_leitura BIGINT PRIMARY KEY,\n    diaSimulado DATETIME NOT NULL,\n    FOREIGN KEY (fk_leitura) REFERENCES leitura(id)\n);\nCREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_leitura_relogio AS\nSELECT l.id, l.fk_colmo, l.distancia, l.altura,\n       COALESCE(s.diaSimulado,l.dtLeitura) AS dtLeitura,\n       l.dtLeitura AS dtReal, (s.fk_leitura IS NOT NULL) AS acelerado\nFROM leitura l LEFT JOIN sensor_dia s ON s.fk_leitura=l.id;\n"
};
const base=process.cwd(), check=process.argv.includes('--check'), saida=new Map();
try {
 if(!fs.existsSync(path.join(base,'app.js')))throw Error('Execute na raiz da Insu+.');
 for(const [p,alteracoes] of Object.entries(dados.edits)){
  let c=fs.readFileSync(path.join(base,p),'utf8').replace(/\r\n/g,'\n');
  for(const [a,b] of alteracoes){if(!c.includes(a))throw Error('Trecho esperado não encontrado em '+p+': '+a.slice(0,100)+'; nenhuma alteração gravada.');c=c.replace(a,b);}
  saida.set(p,c);
 }
 const sql=saida.get('database/01_instalar.sql');
 const inicio=sql.indexOf('CREATE OR REPLACE SQL SECURITY INVOKER VIEW vw_dash_tratamentos AS');
 if(inicio<0)throw Error('Views não encontradas.');
 const migracao='database/07_relogio_simulado.sql';
 if(fs.existsSync(path.join(base,migracao)))throw Error('Migração já existe; não sobrescrevendo.');
 saida.set(migracao,dados.ddl+'\n'+sql.slice(inicio));
 for(const [p,c] of saida){if(p.endsWith('.js'))new vm.Script(c,{filename:p});}
 if(!check)for(const [p,c] of saida){const f=path.join(base,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,c,'utf8');}
 console.log(check?'Verificação concluída; nada gravado.':'Atualização aplicada.');for(const p of saida.keys())console.log(p);
}catch(e){console.error(e.message);process.exitCode=1;}
