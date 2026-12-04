// Aplicador de alterações Insu+ | Branch Arnold, base 2ae6222820038ef6f7e9516aa88f5859e7ce7ce0.
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const dados = {
  "new": {
    "database/05_sensor_demo.sql": "-- Migração não destrutiva. Execute antes de iniciar a nova versão.\nUSE insumais;\n\nCREATE TABLE IF NOT EXISTS sensor_demo (\n    fk_cliente INT PRIMARY KEY,\n    fk_colmo INT NOT NULL UNIQUE,\n    ultimaOrigem VARCHAR(12) DEFAULT NULL,\n    FOREIGN KEY (fk_cliente) REFERENCES cliente(id),\n    FOREIGN KEY (fk_colmo) REFERENCES colmo(id)\n);\n\nCREATE TABLE IF NOT EXISTS sensor_demo_captura (\n    fk_leitura BIGINT PRIMARY KEY,\n    origem VARCHAR(12) NOT NULL,\n    distanciaReal DECIMAL(6,1) DEFAULT NULL,\n    alturaReal DECIMAL(6,1) DEFAULT NULL,\n    crescimentoAcumulado DECIMAL(6,1) NOT NULL DEFAULT 0,\n    FOREIGN KEY (fk_leitura) REFERENCES leitura(id)\n);\n",
    "src/models/sensorDemoModel.js": "// Cria um conjunto reservado na mesma transação do cadastro.\nasync function provisionar(conexao, idCliente) {\n    const [clientes] = await conexao.execute('SELECT id FROM cliente WHERE id = ? FOR UPDATE', [idCliente]);\n    if (!clientes.length) throw new Error('Cliente não encontrado.');\n    const [existentes] = await conexao.execute('SELECT fk_colmo FROM sensor_demo WHERE fk_cliente = ?', [idCliente]);\n    if (existentes.length) return existentes[0].fk_colmo;\n    const [canavial] = await conexao.execute('INSERT INTO canavial (fk_cliente, nome, metaAltura) VALUES (?, ?, ?)', [idCliente, 'Canavial de demonstração', 350]);\n    const [insumo] = await conexao.execute('INSERT INTO insumo (fk_cliente, nome, tipo, descricao) VALUES (?, ?, ?, ?)', [idCliente, 'Insumo padrão - sensor', 'DEMONSTRACAO', 'Coleta automática Data Acquino.']);\n    const [amostra] = await conexao.execute('INSERT INTO amostra (fk_canavial, fk_insumo, nome, dtCicloInit) VALUES (?, ?, ?, CURRENT_DATE)', [canavial.insertId, insumo.insertId, 'Amostra do sensor']);\n    const [colmo] = await conexao.execute('INSERT INTO colmo (fk_amostra, identificacao, distanciaSolo, simulado) VALUES (?, ?, ?, 1)', [amostra.insertId, 'SENSOR-DEMO-01', 400]);\n    await conexao.execute('INSERT INTO sensor_demo (fk_cliente, fk_colmo) VALUES (?, ?)', [idCliente, colmo.insertId]);\n    return colmo.insertId;\n}\nmodule.exports = { provisionar };\n",
    "dat-acqu-ino/package.json": "{\n  \"name\": \"insu-data-acquino\",\n  \"version\": \"1.0.0\",\n  \"private\": true,\n  \"scripts\": {\n    \"start\": \"node main.js\"\n  },\n  \"dependencies\": {\n    \"serialport\": \"^10.4.0\"\n  }\n}\n",
    "dat-acqu-ino/medidas.js": "// Todas as medidas em centímetros. Variação de leitura, não crescimento biológico acelerado.\nconst arredondar = n => Math.round(n * 10) / 10;\nfunction alturaSimulada(random = Math.random) { return arredondar(240 + (random() - 0.5) * 4); }\nfunction interpretarSerial(linha) {\n    const primeiro = String(linha).split(';')[0].trim();\n    if (!/^\\d+(?:\\.\\d+)?$/.test(primeiro)) return null;\n    const distancia = Number(primeiro);\n    return Number.isFinite(distancia) && distancia > 0 ? distancia : null;\n}\nfunction medir(distancia, referencia) {\n    if (!Number.isFinite(distancia) || !Number.isFinite(referencia) || referencia <= 0 || referencia > 99999.9 || distancia <= 0 || distancia > referencia) return null;\n    const d = arredondar(distancia), r = arredondar(referencia);\n    if (d <= 0 || d > r) return null;\n    return { distancia: d, altura: arredondar(r - d), referencia: r };\n}\n// Crescimento acelerado para demonstração. Primeira leitura sem acréscimo.\n// A altura observada em cada captura é a base; o acumulado vem do banco.\nfunction crescer(medida, anterior, random = Math.random) {\n    const limite = arredondar(medida.referencia - 0.1);\n    const alturaAnterior = anterior ? Number(anterior.altura) : null;\n    // Não grava altura menor se uma nova calibração tornou a anterior impossível.\n    if (alturaAnterior !== null && alturaAnterior > limite) return null;\n    const incremento = anterior ? arredondar(0.1 + random() * 0.4) : 0;\n    const acumulado = Math.min(limite, arredondar(Number(anterior?.crescimentoAcumulado || 0) + incremento));\n    const altura = arredondar(Math.min(limite, Math.max(medida.altura + acumulado, alturaAnterior === null ? 0 : alturaAnterior + incremento)));\n    // A queda da captura física é registrada mesmo quando não derruba a curva simulada.\n    const alturaRealAnterior = anterior?.alturaReal == null ? null : Number(anterior.alturaReal);\n    const quedaFisica = alturaRealAnterior !== null && medida.altura < alturaRealAnterior;\n    const quedaCandidata = alturaRealAnterior === null && alturaAnterior !== null && arredondar(medida.altura + acumulado) < alturaAnterior;\n    return { altura, distancia: arredondar(medida.referencia - altura), crescimentoAcumulado: acumulado, quedaDetectada: quedaFisica || quedaCandidata };\n}\nmodule.exports = { alturaSimulada, interpretarSerial, medir, crescer };\n",
    "dat-acqu-ino/main.js": "// Adaptação da Data Acquino: GabrielSilva-CCOK/Insu-_dat-acqu-ino.\nrequire('dotenv').config({path:require('node:path').join(__dirname,'..','.env')});\nconst express = require('express');\nconst { pool } = require('../src/database/config');\nconst { alturaSimulada, interpretarSerial, medir, crescer } = require('./medidas');\nconst INTERVALO = 60000;\nconst modo = (process.env.SENSOR_MODO || 'hibrido').toLowerCase();\nconst referencia = modo === 'simulado' ? 400 : Number(process.env.SENSOR_ALTURA_CM);\nconst origem = {simulado:'SIMULADO', serial:'SERIAL', hibrido:'HIBRIDO'}[modo];\nconst ultimas = [];\nlet amostraSerial = null, porta, servidor, timer;\nlet encerrando = false, emAndamento = Promise.resolve();\n\n// Um alerta aberto por tipo/colmo; resolver na dashboard permite nova ocorrência.\nasync function alertarQueda(conn, colmo, mensagem) {\n    const [abertos] = await conn.execute(\"SELECT id FROM alerta WHERE fk_colmo=? AND tipo='QUEDA_ALTURA' AND status='ABERTO' LIMIT 1\", [colmo]);\n    if (!abertos.length) await conn.execute(\"INSERT INTO alerta (fk_colmo,tipo,mensagem) VALUES (?,'QUEDA_ALTURA',?)\", [colmo,mensagem]);\n}\nasync function registrar(idCliente, medida) {\n    const conn = await pool.getConnection();\n    try {\n        await conn.beginTransaction();\n        const [grupos] = await conn.execute(`SELECT c.id AS colmo, a.id AS amostra\n          FROM sensor_demo sd JOIN colmo c ON c.id=sd.fk_colmo\n          JOIN amostra a ON a.id=c.fk_amostra JOIN canavial ca ON ca.id=a.fk_canavial\n          JOIN insumo i ON i.id=a.fk_insumo JOIN cliente cl ON cl.id=ca.fk_cliente\n          WHERE sd.fk_cliente=? AND ca.fk_cliente=sd.fk_cliente AND i.fk_cliente=sd.fk_cliente\n            AND cl.ativo=1 AND ca.ativo=1 AND i.ativo=1 AND c.ativo=1 AND c.simulado=1\n            AND a.status='EM_ANDAMENTO' FOR UPDATE`, [idCliente]);\n        if (!grupos.length) { await conn.commit(); return false; }\n        const g = grupos[0];\n        const [recentes] = await conn.execute(`SELECT id FROM leitura WHERE fk_colmo=? AND dtLeitura > DATE_SUB(NOW(), INTERVAL 60 SECOND) LIMIT 1`, [g.colmo]);\n        if (recentes.length) { await conn.commit(); return false; }\n        // Recupera a última altura gravada independentemente da origem, inclusive após reiniciar.\n        const [anteriores] = await conn.execute(`SELECT l.altura, sc.alturaReal, sc.origem, sc.crescimentoAcumulado\n          FROM leitura l LEFT JOIN sensor_demo_captura sc ON sc.fk_leitura=l.id\n          WHERE l.fk_colmo=? ORDER BY l.dtLeitura DESC,l.id DESC LIMIT 1`, [g.colmo]);\n        const anterior = anteriores[0];\n        const resultado = modo === 'serial' ? {...medida, crescimentoAcumulado:0} : crescer(medida, anterior);\n        if (!resultado) {\n            await alertarQueda(conn,g.colmo,'Calibração incompatível com a altura anterior. Leitura não gravada; confira a referência do sensor.');\n            await conn.commit(); return false;\n        }\n        if (resultado.quedaDetectada && modo === 'hibrido') {\n            await alertarQueda(conn,g.colmo,`Queda na medição física ou candidata (${medida.altura.toFixed(1)} cm). Crescimento demonstrativo preservado; confira o sensor.`);\n        }\n        await conn.execute('UPDATE colmo SET distanciaSolo=? WHERE id=?', [medida.referencia, g.colmo]);\n        const [leitura] = await conn.execute('INSERT INTO leitura (fk_colmo, distancia, altura) VALUES (?, ?, ?)', [g.colmo, resultado.distancia, resultado.altura]);\n        await conn.execute(`INSERT INTO sensor_demo_captura (fk_leitura,origem,distanciaReal,alturaReal,crescimentoAcumulado)\n          VALUES (?,?,?,?,?)`, [leitura.insertId, origem, modo==='simulado'?null:medida.distancia, modo==='simulado'?null:medida.altura, resultado.crescimentoAcumulado]);\n        await conn.execute('UPDATE sensor_demo SET ultimaOrigem=? WHERE fk_cliente=?', [origem, idCliente]);\n        // Meta inicial somente na primeira coleta; metas existentes não são alteradas.\n        const [metas] = await conn.execute('SELECT id FROM meta WHERE fk_amostra=? LIMIT 1', [g.amostra]);\n        if (!metas.length) {\n            const [usuarios] = await conn.execute(\"SELECT id FROM usuario WHERE fk_cliente=? AND ativo=1 AND perfil='ADMIN' ORDER BY id LIMIT 1\", [idCliente]);\n            const alvo = Math.min(medida.referencia, Math.max(350, resultado.altura + 10));\n            if (usuarios.length && alvo > resultado.altura) {\n                const [meta] = await conn.execute(`INSERT INTO meta (fk_amostra,fk_usuario,alturaInicial,alturaMeta,dtLimite,simulado) VALUES (?,?,?,?,DATE_ADD(NOW(), INTERVAL 30 DAY),1)`, [g.amostra, usuarios[0].id, resultado.altura, alvo]);\n                await conn.execute('INSERT INTO meta_colmo (fk_meta,fk_colmo,alturaInicial) VALUES (?,?,?)', [meta.insertId, g.colmo, resultado.altura]);\n            }\n        }\n        await conn.commit(); return resultado;\n    } catch (err) { await conn.rollback(); throw err; }\n    finally { conn.release(); }\n}\nasync function coletar() {\n    let medida;\n    if (modo === 'simulado') medida = medir(referencia - 240, referencia);\n    else {\n        const captura = amostraSerial;\n        amostraSerial = null;\n        if (!captura || Date.now() - captura.ts > 120000) { console.warn('Sem leitura serial nova.'); return; }\n        medida = medir(captura.distancia, referencia);\n    }\n    if (!medida) { console.warn('Distância incompatível com a calibração.'); return; }\n    const [clientes] = await pool.execute('SELECT fk_cliente FROM sensor_demo ORDER BY fk_cliente');\n    let gravadas = 0;\n    for (const cliente of clientes) {\n        try { const r = await registrar(cliente.fk_cliente, medida); if (r) { gravadas++; console.log('Cliente', cliente.fk_cliente, 'altura demonstrativa:', r.altura, 'crescimento acumulado:', r.crescimentoAcumulado); } }\n        catch (erro) { console.error('Falha ao persistir leitura:', erro.code || erro.message); }\n    }\n    if (gravadas) { ultimas.push(medida.distancia); if (ultimas.length > 60) ultimas.shift(); }\n    console.log(origem, 'distância:', medida.distancia, 'altura:', medida.altura, 'clientes gravados:', gravadas);\n}\nfunction agendar() {\n    if (encerrando) return;\n    emAndamento = coletar().catch(erro => console.error('Falha de coleta:', erro.code || erro.message))\n        .finally(() => { if (!encerrando) timer = setTimeout(agendar, INTERVALO); });\n}\nasync function iniciar() {\n    if (!['serial','simulado','hibrido'].includes(modo) || !Number.isFinite(referencia) || referencia <= 0 || referencia > 99999.9) throw new Error('Configure SENSOR_MODO=hibrido ou serial e SENSOR_ALTURA_CM, ou SENSOR_MODO=simulado.');\n    await pool.execute('SELECT fk_cliente FROM sensor_demo LIMIT 1');\n    await pool.execute('SELECT fk_leitura FROM sensor_demo_captura LIMIT 1');\n    if (modo !== 'simulado') {\n        const { SerialPort, ReadlineParser } = require('serialport');\n        const portas = await SerialPort.list();\n        const normalizar = s => String(s || '').toLowerCase().replace(/^0x/,'').replace(/^0+/,'');\n        const arduino = portas.find(p => normalizar(p.vendorId)==='2341' && normalizar(p.productId)==='43');\n        const caminho = process.env.SENSOR_PORTA || arduino?.path;\n        if (!caminho) throw new Error('Arduino não encontrado. Configure SENSOR_PORTA.');\n        porta = new SerialPort({path:caminho,baudRate:9600,autoOpen:false});\n        porta.on('error', err => { amostraSerial=null; console.error('Serial:', err.message); });\n        porta.on('close', () => { amostraSerial=null; console.warn('Serial desconectada; reinicie após reconectar.'); });\n        porta.pipe(new ReadlineParser({delimiter:'\\n'})).on('data', linha => {\n            const distancia = interpretarSerial(linha);\n            if (distancia !== null) amostraSerial = {distancia,ts:Date.now()};\n        });\n        await new Promise((resolve,reject) => porta.open(err => err ? reject(err) : resolve()));\n    }\n    const app = express();\n    app.get('/sensores/digital', (_,res) => res.json(ultimas));\n    servidor = app.listen(Number(process.env.SENSOR_API_PORT || 3300), '127.0.0.1', () => console.log('Data Acquino:', origem));\n    servidor.on('error', err => { console.error(err.message); process.exitCode=1; encerrar().catch(console.error); });\n    if (modo !== 'simulado') timer = setTimeout(agendar, INTERVALO); else agendar();\n}\nasync function encerrar() {\n    if (encerrando) return;\n    encerrando=true; clearTimeout(timer); await emAndamento;\n    if (servidor) servidor.close();\n    if (porta?.isOpen) await new Promise(resolve => porta.close(() => resolve()));\n    await pool.end();\n}\nprocess.on('SIGINT', () => encerrar().catch(console.error));\nprocess.on('SIGTERM', () => encerrar().catch(console.error));\niniciar().catch(async err => {console.error(err.message);process.exitCode=1;await encerrar();});\n",
    "scripts/provisionar-sensor-demo.js": "require('dotenv').config({path:require('node:path').join(__dirname,'..','.env')});\nconst {pool}=require('../src/database/config');\nconst {provisionar}=require('../src/models/sensorDemoModel');\n(async()=>{\n    const id=Number(process.argv[2]);\n    if(!Number.isSafeInteger(id)||id<=0)throw new Error('Uso: node scripts/provisionar-sensor-demo.js ID_CLIENTE');\n    const conn=await pool.getConnection();\n    try{await conn.beginTransaction();const colmo=await provisionar(conn,id);await conn.commit();console.log('Colmo padrão:',colmo);}\n    catch(err){await conn.rollback();throw err;}finally{conn.release();}\n})().catch(err=>{console.error(err.message);process.exitCode=1;}).finally(()=>pool.end());\n",
    "tests/sensorDemo.test.js": "const {test}=require('node:test');\nconst assert=require('node:assert/strict');\nconst {alturaSimulada,interpretarSerial,medir,crescer}=require('../dat-acqu-ino/medidas');\nconst {provisionar}=require('../src/models/sensorDemoModel');\ntest('simulação varia perto de 240 cm',()=>{\n    assert.equal(alturaSimulada(()=>0),238);\n    assert.equal(alturaSimulada(()=>0.5),240);\n    assert.equal(alturaSimulada(()=>0.999),242);\n    assert.deepEqual(medir(160,400),{distancia:160,altura:240,referencia:400});\n});\ntest('serial valida formato e calibração',()=>{\n    assert.equal(interpretarSerial('160.2;0\\r'),160.2);\n    for(const v of ['','-2','0','abc','12abc'])assert.equal(interpretarSerial(v),null);\n    assert.equal(medir(401,400),null);\n    assert.equal(medir(0,400),null);\n    assert.equal(medir(160.2,400).altura,239.8);\n});\ntest('provisionamento vinculado e idempotente',async()=>{\n    const chamadas=[];let existe=false;\n    const conn={execute:async(sql,params)=>{\n        chamadas.push([sql,params]);\n        if(sql.startsWith('SELECT id FROM cliente'))return [[{id:9}]];\n        if(sql.startsWith('SELECT fk_colmo'))return [existe?[{fk_colmo:44}]:[]];\n        if(sql.includes('INSERT INTO canavial'))return [{insertId:11}];\n        if(sql.includes('INSERT INTO insumo'))return [{insertId:22}];\n        if(sql.includes('INSERT INTO amostra'))return [{insertId:33}];\n        if(sql.includes('INSERT INTO colmo'))return [{insertId:44}];\n        existe=true;return [{affectedRows:1}];\n    }};\n    assert.equal(await provisionar(conn,9),44);\n    assert.deepEqual(chamadas[4][1].slice(0,2),[11,22]);\n    assert.deepEqual(chamadas[6][1],[9,44]);\n    const antes=chamadas.length;assert.equal(await provisionar(conn,9),44);assert.equal(chamadas.length-antes,2);\n});\n\ntest('crescimento híbrido acumulado, com sensor estático e reinício', () => {\n    const m = medir(160,400);\n    const a = crescer(m,null,()=>0.5);\n    const b = crescer(m,a,()=>0.5);\n    const c = crescer(m,b,()=>0.99);\n    assert.deepEqual(a,{altura:240,distancia:160,crescimentoAcumulado:0,quedaDetectada:false});\n    assert.equal(b.altura,240.3);\n    assert.equal(c.altura,240.8);\n    assert.equal(c.crescimentoAcumulado,0.8);\n    assert.equal(crescer(m,{altura:399.9,crescimentoAcumulado:159.9},()=>0.99).altura,399.9);\n});\n\ntest('queda física não reduz a altura demonstrativa e sinaliza alerta',()=>{\n    const anterior={altura:241,alturaReal:240,crescimentoAcumulado:1};\n    const r=crescer(medir(165,400),anterior,()=>0.5);\n    assert.equal(r.altura,241.3);\n    assert.equal(r.quedaDetectada,true);\n    assert.equal(r.distancia,158.7);\n    const pequena=crescer(medir(160.1,400),anterior,()=>0.99);\n    assert.equal(pequena.quedaDetectada,true);\n    assert.ok(pequena.altura>=anterior.altura);\n});\ntest('limite físico preserva série e rejeita calibração incompatível',()=>{\n    const anterior={altura:399.9,alturaReal:240,crescimentoAcumulado:160};\n    assert.equal(crescer(medir(160,400),anterior,()=>0.99).altura,399.9);\n    assert.equal(crescer(medir(100,300),anterior,()=>0.99),null);\n});\ntest('sequência de 1000 capturas variadas não regride',()=>{\n    let anterior=null;\n    for(let i=0;i<1000;i++){\n        const medida=medir(160+Math.sin(i)*5,400);\n        const r=crescer(medida,anterior,()=>((i*17)%100)/100);\n        assert.ok(r.altura<=399.9);\n        if(anterior) assert.ok(r.altura>=anterior.altura);\n        anterior={...r,alturaReal:medida.altura};\n    }\n});\n",
    "dat-acqu-ino/README.md": "# Data Acquino — crescimento demonstrativo\n\nAdaptação de https://github.com/GabrielSilva-CCOK/Insu-_dat-acqu-ino. Use o .env da raiz do Insu+ e o mesmo MySQL.\n\n## Modo híbrido (padrão para a apresentação)\n\n```env\nSENSOR_MODO=hibrido\nSENSOR_PORTA=COM3\nSENSOR_ALTURA_CM=400\nSENSOR_API_PORT=3300\n```\n\nCOM3 e 400 cm são exemplos; ajuste para seu equipamento. A referência é a distância vertical entre sensor e solo, em cm. O Arduino transmite distância em cm a 9600 baud, primeiro campo de cada linha. Feche o monitor serial antes de iniciar. A cada minuto, a Data Acquino exige uma nova captura válida. Sem ela, não há leitura simulada. A primeira leitura define a altura real inicial; a cada leitura posterior acrescenta de 0,1 a 0,5 cm ao crescimento acumulado usando Math.random(). A altura demonstrativa combina a altura física atual com o crescimento acumulado e nunca fica abaixo da última altura gravada: avança pelo menos o incremento sorteado enquanto houver espaço até o limite da referência menos 0,1 cm. Ao atingir esse limite, estabiliza. Se a calibração ficar abaixo da altura anterior, a nova leitura é recusada. Uma queda na captura física ou na altura candidata gera QUEDA_ALTURA na tabela alerta; há no máximo um alerta aberto deste tipo por colmo, resolvível na dashboard. Não é crescimento biológico real: a escala é acelerada exclusivamente para demonstração. Não altere modo ou calibração durante o experimento. O modo serial puro continua gravando a medição física sem correção; para garantir a curva demonstrativa não decrescente, use somente o modo híbrido ou simulado no conjunto de demonstração.\n\nO banco grava em leitura a altura e distância demonstrativas coerentes; sensor_demo_captura guarda a distância e altura física original, origem e crescimento acumulado. Os KPIs usam a altura demonstrativa. O gráfico de evolução possui visão por minuto (altura demonstrativa e física) e visão original da meta (observado, planejado, meta e projeção quando disponível). O gráfico de ritmo alterna entre cm/min observados e o cm/dia original; não transforma um minuto de demonstração em crescimento diário. O estado acumulado persiste ao reiniciar o serviço. Uma captura é replicada para conjuntos padrão de demonstração ativos, nunca para colmos de produção. As contas não compartilham registros. O ritmo diário mantém a exigência de tempo suficiente; não extrapolamos minutos para dias.\n\nOutros modos: SENSOR_MODO=serial (sem crescimento artificial), SENSOR_MODO=simulado (sem Arduino, base 240 cm e crescimento acumulado). Ambos são explicitamente demonstrativos. Se mudar de modo, a série histórica pode misturar origens; prefira uma conta de teste nova.\n\n## Executar\n\n1. Na VM, execute database/05_sensor_demo.sql (ou 06_sensor_crescimento.sql se já aplicou a versão anterior de 05).\n2. Na raiz: npm install e npm install --prefix dat-acqu-ino.\n3. Inicie o site com npm start. Em outro terminal, npm start --prefix dat-acqu-ino.\n4. Cadastre uma empresa; para uma conta antiga, use node scripts/provisionar-sensor-demo.js ID_CLIENTE.\n5. Confira a dashboard. O primeiro registro híbrido ocorre depois de um minuto. O endpoint local /sensores/digital fornece até 60 distâncias de captura; a dashboard consulta o MySQL.\n\n```sql\nSELECT l.dtLeitura, l.fk_colmo, sc.origem, sc.distanciaReal, sc.alturaReal,\n       sc.crescimentoAcumulado, l.altura AS alturaDemonstrativa\nFROM leitura l JOIN sensor_demo_captura sc ON sc.fk_leitura=l.id\nORDER BY l.dtLeitura DESC, l.id DESC LIMIT 20;\n```\n\nPare com Ctrl+C. O serviço precisa permanecer ativo e conectado à VM. Se a serial desconectar, reconecte e reinicie.\n",
    "database/06_sensor_crescimento.sql": "-- Para instalações que já aplicaram a versão anterior da integração.\nUSE insumais;\n\nCREATE TABLE IF NOT EXISTS sensor_demo_captura (\n    fk_leitura BIGINT PRIMARY KEY,\n    origem VARCHAR(12) NOT NULL,\n    distanciaReal DECIMAL(6,1) DEFAULT NULL,\n    alturaReal DECIMAL(6,1) DEFAULT NULL,\n    crescimentoAcumulado DECIMAL(6,1) NOT NULL DEFAULT 0,\n    FOREIGN KEY (fk_leitura) REFERENCES leitura(id)\n);\n"
  },
  "edits": {
    "database/01_instalar.sql": [
      [
        "Instalação completa: 10 tabelas e 10 views",
        "Instalação completa: 12 tabelas e 10 views"
      ],
      [
        "CREATE TABLE IF NOT EXISTS leitura (",
        "CREATE TABLE IF NOT EXISTS sensor_demo (\n    fk_cliente INT PRIMARY KEY,\n    fk_colmo INT NOT NULL UNIQUE,\n    ultimaOrigem VARCHAR(12) DEFAULT NULL,\n    FOREIGN KEY (fk_cliente) REFERENCES cliente(id),\n    FOREIGN KEY (fk_colmo) REFERENCES colmo(id)\n);\n\nCREATE TABLE IF NOT EXISTS leitura ("
      ],
      [
        "CREATE TABLE IF NOT EXISTS alerta (",
        "CREATE TABLE IF NOT EXISTS sensor_demo_captura (\n    fk_leitura BIGINT PRIMARY KEY,\n    origem VARCHAR(12) NOT NULL,\n    distanciaReal DECIMAL(6,1) DEFAULT NULL,\n    alturaReal DECIMAL(6,1) DEFAULT NULL,\n    crescimentoAcumulado DECIMAL(6,1) NOT NULL DEFAULT 0,\n    FOREIGN KEY (fk_leitura) REFERENCES leitura(id)\n);\n\nCREATE TABLE IF NOT EXISTS alerta ("
      ]
    ],
    "src/models/usuarioModel.js": [
      [
        "var crypto = require(\"crypto\");",
        "var crypto = require(\"crypto\");\nvar sensorDemo = require(\"./sensorDemoModel\");"
      ],
      [
        "        await conexao.commit();",
        "        await sensorDemo.provisionar(conexao, cliente.insertId);\n        await conexao.commit();"
      ]
    ],
    "src/controllers/gerenciamentoController.js": [
      [
        "async function criarRegistro(consultar, tipo, corpo, idCliente) {",
        "// O conjunto reservado não pode ser editado nem receber outros grupos/colmos.\nasync function exigirRegistroComum(q, tipo, id, cliente) {\n  const coluna = { canaviais: 'ca.id', insumos: 'a.fk_insumo', amostras: 'a.id', colmos: 'c.id' }[tipo];\n  if (!coluna) return;\n  const rows = await q(`SELECT sd.fk_colmo FROM sensor_demo sd\n    JOIN colmo c ON c.id=sd.fk_colmo JOIN amostra a ON a.id=c.fk_amostra\n    JOIN canavial ca ON ca.id=a.fk_canavial\n    WHERE sd.fk_cliente=? AND ca.fk_cliente=sd.fk_cliente AND ${coluna}=?`, [cliente, id]);\n  if (rows.length) throw erroHttp(409, 'O conjunto padrão do sensor é reservado e permanece ativo.');\n}\n\nasync function criarRegistro(consultar, tipo, corpo, idCliente) {"
      ],
      [
        "      const idInsumo = corpo.fk_insumo",
        "      await exigirRegistroComum(consultar, 'canaviais', idCanavial, idCliente);\n      const idInsumo = corpo.fk_insumo"
      ],
      [
        "        : null;\n      return consultar(",
        "        : null;\n      if (idInsumo) await exigirRegistroComum(consultar, 'insumos', idInsumo, idCliente);\n      return consultar("
      ],
      [
        "      const idAmostra = await validarPertenceAoCliente(consultar, 'amostras', corpo.fk_amostra, idCliente, true);",
        "      const idAmostra = await validarPertenceAoCliente(consultar, 'amostras', corpo.fk_amostra, idCliente, true);\n      await exigirRegistroComum(consultar, 'amostras', idAmostra, idCliente);"
      ],
      [
        "    const dados = montarDadosEdicao(tipo, corpo, idAlvo, usuario.idUsuario);",
        "    const dados = montarDadosEdicao(tipo, corpo, idAlvo, usuario.idUsuario);\n    await exigirRegistroComum(q, tipo, idAlvo, usuario.idCliente);"
      ],
      [
        "  const registros = await db.executar(CONSULTAS_LISTAGEM[tipo], [usuario.idCliente]);\n  res.json(registros);",
        "  const registros = await db.executar(CONSULTAS_LISTAGEM[tipo], [usuario.idCliente]);\n  const campo = { canaviais: 'canavial', insumos: 'insumo', amostras: 'amostra', colmos: 'colmo' }[tipo];\n  if (campo && registros.length) {\n    const [padrao] = await db.executar(`SELECT ca.id AS canavial, a.fk_insumo AS insumo, a.id AS amostra, c.id AS colmo\n      FROM sensor_demo sd JOIN colmo c ON c.id=sd.fk_colmo\n      JOIN amostra a ON a.id=c.fk_amostra JOIN canavial ca ON ca.id=a.fk_canavial\n      WHERE sd.fk_cliente=? AND ca.fk_cliente=sd.fk_cliente`, [usuario.idCliente]);\n    if (padrao) registros.forEach(r => { r.sensorDemo = Number(r.id) === Number(padrao[campo]); });\n  }\n  res.json(registros);"
      ]
    ],
    "src/controllers/metaController.js": [
      [
        "              DATE_FORMAT(dtLimite, '%Y-%m-%d') AS dataLimite",
        "              DATE_FORMAT(dtLimite, '%Y-%m-%d') AS dataLimite,\n              (SELECT sd.fk_colmo FROM sensor_demo sd JOIN colmo c ON c.id=sd.fk_colmo\n               WHERE sd.fk_cliente=vw_dash_kpis.idCliente AND c.fk_amostra=vw_dash_kpis.idAmostra) AS sensorDemoColmo,\n              (SELECT sd.ultimaOrigem FROM sensor_demo sd JOIN colmo c ON c.id=sd.fk_colmo\n               WHERE sd.fk_cliente=vw_dash_kpis.idCliente AND c.fk_amostra=vw_dash_kpis.idAmostra) AS sensorOrigem"
      ],
      [
        "    const avisos = montarAvisosPainel({",
        "    // Série intradiária separada da série diária: não altera os cálculos agronômicos.\n    const sensorPontos = kpis.sensorDemoColmo ? (await q(\n      `SELECT UNIX_TIMESTAMP(l.dtLeitura) AS ts, l.altura, l.distancia, sc.alturaReal, sc.origem, sc.crescimentoAcumulado\n       FROM vw_dash_tratamentos t JOIN sensor_demo sd ON sd.fk_cliente=t.idCliente\n       JOIN colmo c ON c.id=sd.fk_colmo AND c.fk_amostra=t.idAmostra\n       JOIN leitura l ON l.fk_colmo=c.id\n       LEFT JOIN sensor_demo_captura sc ON sc.fk_leitura=l.id\n       WHERE t.idCliente=? AND t.idCanavial=? AND t.idAmostra=?\n         AND l.dtLeitura<=FROM_UNIXTIME(?)\n       ORDER BY l.dtLeitura DESC, l.id DESC LIMIT 60`,\n      [...parametros, agora]\n    )).reverse().map(l => ({ ts: Number(l.ts), altura: Number(l.altura), distancia: Number(l.distancia), alturaReal: paraNumeroOuNulo(l.alturaReal), origem: l.origem || null, crescimentoAcumulado: paraNumeroOuNulo(l.crescimentoAcumulado) })) : null;\n    const ultimaSensor = sensorPontos?.at(-1);\n    const alturaSensorAtual = ultimaSensor && agora - ultimaSensor.ts <= SILENCIO ? ultimaSensor.altura : null;\n\n    const avisos = montarAvisosPainel({"
      ],
      [
        "      pontos,\n      intervalos:",
        "      pontos,\n      sensorDemo: Boolean(kpis.sensorDemoColmo),\n      sensorOrigem: kpis.sensorOrigem || null,\n      sensorPontos,\n      alturaSensorAtual,\n      intervalos:"
      ]
    ],
    "public/dashboard/dash-home.html": [
      [
        "<h4>Ganho sobre o controle</h4>",
        "<h4 id=\"kpi-ganho-titulo\">Ganho sobre o controle</h4>"
      ],
      [
        "<h3>Evolução da meta</h3><p>Altura medida, planejada e projetada (cm)</p>",
        "<h3 id=\"grafico-meta-titulo\">Evolução da meta</h3><p id=\"grafico-meta-subtitulo\">Altura medida, planejada e projetada (cm)</p><button id=\"alternar-graficos-sensor\" class=\"botao-meta secundario\" type=\"button\" hidden>Ver evolução da meta</button>"
      ],
      [
        "<h3>Ritmo de crescimento</h3><p>Média em cm/dia entre medições disponíveis</p>",
        "<h3 id=\"grafico-ritmo-titulo\">Ritmo de crescimento</h3><p id=\"grafico-ritmo-subtitulo\">Média em cm/dia entre medições disponíveis</p>"
      ]
    ],
    "public/dashboard/js/metas.js": [
      [
        "$('badge-demo').hidden = !p.simulado;",
        "$('badge-demo').hidden = !p.simulado; texto('badge-demo', p.sensorDemo ? (p.sensorOrigem === 'HIBRIDO' ? 'Arduino físico + crescimento simulado' : p.sensorOrigem === 'SERIAL' ? 'Demonstração · Arduino físico' : p.sensorOrigem === 'SIMULADO' ? 'Demonstração · Math.random()' : 'Demonstração · aguardando coleta') : 'Dados de demonstração');"
      ],
      [
        "        texto('kpi-ganho', p.ganhoSobreControle",
        "        texto('kpi-ganho-titulo', p.sensorDemo ? 'Altura demonstrativa' : 'Ganho sobre o controle');\n        texto('kpi-ganho', p.ganhoSobreControle"
      ],
      [
        "'Diferença de crescimento durante a meta.');",
        "'Diferença de crescimento durante a meta.');\n        if (p.sensorDemo) { texto('kpi-ganho', medida(p.alturaSensorAtual,'cm')); texto('kpi-ganho-desc', 'Altura com crescimento simulado quando aplicável'); }"
      ],
      [
        "        const observado = p.pontos.map",
        "        texto('grafico-meta-titulo', p.sensorDemo ? 'Crescimento da cana por minuto' : 'Evolução da meta');\n        texto('grafico-meta-subtitulo', p.sensorDemo ? 'Altura demonstrativa e altura física, quando disponível' : 'Altura medida, planejada e projetada (cm)');\n        const observado = p.pontos.map"
      ],
      [
        "        graficoMeta = new Chart($('grafico-meta'),",
        "        if (p.sensorDemo) {\n            const pontos = p.sensorPontos || [];\n            const base = pontos[0]?.ts ?? p.referencia;\n            graficoMeta = new Chart($('grafico-meta'), {type:'line',data:{datasets:[{label:'Altura demonstrativa (cm)',data:pontos.map(v=>({x:(v.ts-base)/60,y:v.altura})),borderColor:cor,backgroundColor:cor,pointRadius:3,tension:0},{label:'Altura física (cm)',data:pontos.map(v=>({x:(v.ts-base)/60,y:v.alturaReal})),borderColor:plano,borderDash:[5,4],pointRadius:2,spanGaps:false,tension:0}]},options:{...opcoesVisuais,scales:{x:{...eixo,type:'linear',min:0,title:{display:true,text:'Minutos desde a primeira leitura exibida'}},y:{...eixo,title:{display:true,text:'Altura (cm)'}}}}});\n        } else graficoMeta = new Chart($('grafico-meta'),"
      ],
      [
        "texto('grafico-meta-msg', observado.length ?",
        "texto('grafico-meta-msg', p.sensorDemo ? ((p.sensorPontos || []).length ? 'Crescimento acelerado de demonstração, não crescimento biológico real. A linha física usa as capturas originais; novas leituras chegam a cada minuto.' : 'Aguardando a primeira leitura da Data Acquino.') : observado.length ?"
      ],
      [
        "    function renderGraficos(p) {",
        "    let visaoSensorMinuto = true;\n    $('alternar-graficos-sensor').onclick = () => {\n        if (!painel?.sensorDemo) return;\n        visaoSensorMinuto = !visaoSensorMinuto;\n        renderGraficos(painel);\n    };\n    function renderGraficos(p) {\n        if (graficoMeta) { graficoMeta.destroy(); graficoMeta = null; }\n        if (graficoRitmo) { graficoRitmo.destroy(); graficoRitmo = null; }\n        const porMinuto = p.sensorDemo && visaoSensorMinuto;\n        $('alternar-graficos-sensor').hidden = !p.sensorDemo;\n        texto('alternar-graficos-sensor', porMinuto ? 'Ver evolução da meta' : 'Ver leituras por minuto');"
      ],
      [
        "texto('grafico-meta-titulo', p.sensorDemo ? 'Crescimento da cana por minuto' : 'Evolução da meta');",
        "texto('grafico-meta-titulo', porMinuto ? 'Evolução da altura por minuto' : 'Evolução da meta');"
      ],
      [
        "texto('grafico-meta-subtitulo', p.sensorDemo ? 'Altura demonstrativa e altura física, quando disponível' : 'Altura medida, planejada e projetada (cm)');",
        "texto('grafico-meta-subtitulo', porMinuto ? 'Altura demonstrativa e altura física, quando disponível' : 'Altura medida, planejada e projetada (cm)');"
      ],
      [
        "        if (p.sensorDemo) {\n            const pontos = p.sensorPontos || [];",
        "        if (porMinuto) {\n            const pontos = p.sensorPontos || [];"
      ],
      [
        "        const barras=p.intervalos.map(i=>({x:x(i.fim),y:i.ritmo}));",
        "        if (porMinuto) {\n            const pontos = p.sensorPontos || [];\n            const base = pontos[0]?.ts ?? p.referencia;\n            const taxas = pontos.slice(1).flatMap((v,i) => {\n                const anterior = pontos[i], minutos = (v.ts-anterior.ts)/60;\n                return minutos > 0 ? [{x:(v.ts-base)/60,y:(v.altura-anterior.altura)/minutos}] : [];\n            });\n            texto('grafico-ritmo-titulo','Ritmo de crescimento por minuto');\n            texto('grafico-ritmo-subtitulo','Variação demonstrativa em cm/min entre capturas');\n            graficoRitmo = new Chart($('grafico-ritmo'),{type:'bar',data:{datasets:[{label:'Crescimento demonstrativo',data:taxas,backgroundColor:cor}]},options:{...opcoesVisuais,scales:{x:{...eixo,type:'linear',min:0,title:{display:true,text:'Minutos desde a primeira leitura exibida'}},y:{...eixo,beginAtZero:true,title:{display:true,text:'cm/min'}}}}});\n            texto('grafico-meta-msg',pontos.length ? 'Crescimento acelerado de demonstração. A linha física preserva a captura original.' : 'Aguardando a primeira leitura da Data Acquino.');\n            texto('grafico-ritmo-msg',taxas.length ? 'Taxa demonstrativa por minuto; não equivale ao crescimento biológico diário.' : 'Aguardando duas leituras com horários distintos.');\n            return;\n        }\n        texto('grafico-ritmo-titulo','Ritmo de crescimento');\n        texto('grafico-ritmo-subtitulo','Média em cm/dia entre medições disponíveis');\n        const barras=p.intervalos.map(i=>({x:x(i.fim),y:i.ritmo}));"
      ],
      [
        "texto('grafico-meta-msg', p.sensorDemo ? ((p.sensorPontos || []).length ? 'Crescimento acelerado de demonstração, não crescimento biológico real. A linha física usa as capturas originais; novas leituras chegam a cada minuto.' : 'Aguardando a primeira leitura da Data Acquino.') : observado.length ?",
        "texto('grafico-meta-msg', observado.length ?"
      ]
    ],
    "public/dashboard/js/gerenciamento-final.js": [
      [
        "else if(edit)actions.append(btn('Editar',()=>open(x)));",
        "else if(x.sensorDemo)actions.append(el('span','Padrão protegido'));else if(edit)actions.append(btn('Editar',()=>open(x)));"
      ],
      [
        ".filter(x=>x.ativo==null?x.status==='EM_ANDAMENTO':Number(x.ativo));",
        ".filter(x=>!x.sensorDemo&&(x.ativo==null?x.status==='EM_ANDAMENTO':Number(x.ativo)));"
      ]
    ],
    "tests/metaViews.test.js": [
      [
        "            const nome = sql.match(/FROM (vw_dash_\\w+)/)[1];",
        "            if (sql.includes('LIMIT 60')) return [dados.sensorPontos || []];\n            const nome = sql.match(/FROM (vw_dash_\\w+)/)[1];"
      ],
      [
        "    assert.equal(body.meta,null); assert.equal(body.metricas,null); assert.equal(body.ritmoSemMeta,1.5);\n});",
        "    assert.equal(body.meta,null); assert.equal(body.metricas,null); assert.equal(body.ritmoSemMeta,1.5);\n});\ntest('grupo padrão devolve série por minuto sem alterar a série diária', async () => {\n    preparar();\n    dados.vw_dash_kpis[0].sensorDemoColmo=44;\n    dados.vw_dash_kpis[0].sensorOrigem='HIBRIDO';\n    dados.sensorPontos=[{ts:ref,altura:'240.2',distancia:'159.8',alturaReal:'240',origem:'HIBRIDO',crescimentoAcumulado:'0.2'},{ts:ref-60,altura:'239.8',distancia:'160.2'}];\n    const {codigo,body}=await chamar(controller.painel);\n    assert.equal(codigo,200); assert.equal(body.sensorDemo,true);\n    assert.equal(body.sensorOrigem,'HIBRIDO'); assert.equal(body.alturaSensorAtual,240.2); assert.equal(body.sensorPontos.at(-1).alturaReal,240);\n    assert.deepEqual(body.sensorPontos.map(p=>p.ts),[ref-60,ref]);\n    assert.equal(body.pontos.length,2);assert.equal(body.intervalos.length,1);\n    assert.deepEqual(chamadas.find(c=>c.sql.includes('LIMIT 60')).args,[8,1,2,ref]);\n});"
      ]
    ],
    "README.md": [
      [
        "Nesta versão as medições são inseridas manualmente no MySQL; a integração automática de sensores não é necessária à demonstração.",
        "A coleta automática demonstrativa é feita pela Data Acquino, com Arduino físico e crescimento acelerado identificado, ou outros modos de teste."
      ],
      [
        "Copie `.env.example` para `.env.dev` (configuração atualmente selecionada em `app.js`), preencha as credenciais e configure um `JWT_SECRET` próprio. Se usar produção, configure `.env` e selecione o ambiente em `app.js`.",
        "Configure `.env` na raiz (arquivo selecionado em `app.js`), preencha as credenciais e configure um `JWT_SECRET` próprio."
      ],
      [
        "Cadastre a estrutura em Gerenciamento e insira as leituras reais ou de demonstração conforme `database/LEIA-ME.md`. A comparação requer pelo menos duas datas em comum; o cálculo de ritmo da meta requer 24 horas desde seu início. Não há geração automática de dados.",
        "O cadastro cria um conjunto demonstrativo ativo. Para a coleta por minuto, veja [Data Acquino](dat-acqu-ino/README.md). Estruturas adicionais podem ser cadastradas em Gerenciamento. A comparação e o ritmo diário exigem histórico suficiente."
      ],
      [
        "10 tabelas: cliente, usuario, canavial, insumo, amostra, colmo, leitura, alerta, meta e meta_colmo.",
        "12 tabelas: cliente, usuario, canavial, insumo, amostra, colmo, leitura, alerta, meta, meta_colmo sensor_demo e sensor_demo_captura. Bancos existentes: execute `database/05_sensor_demo.sql` antes de iniciar a nova versão."
      ],
      [
        "A coleta automatizada de sensores não está integrada nesta versão.",
        "A coleta automatizada está em `dat-acqu-ino/`."
      ],
      [
        "36 testes automatizados aprovados.",
        "Execute `npm test` para validar também os testes do sensor; a integração requer teste adicional com MySQL e Arduino."
      ]
    ],
    "database/LEIA-ME.md": [
      [
        "O arquivo único cria as 10 tabelas e as 10 views.",
        "O arquivo único cria as 12 tabelas e as 10 views. Para um banco existente, execute `mysql -u root -p < database/05_sensor_demo.sql` antes de atualizar a aplicação."
      ],
      [
        "1. Cadastre o cliente e usuário pelo site (a senha é protegida por scrypt).",
        "1. Cadastre o cliente e usuário pelo site (a senha é protegida por scrypt). O conjunto padrão do sensor é criado junto. Para coleta por minuto, inicie a Data Acquino."
      ],
      [
        "A aplicação não cria leituras ou alertas persistidos a partir destes INSERTs; avisos calculados continuam disponíveis.",
        "A Data Acquino cria leituras no conjunto demonstrativo (veja `../dat-acqu-ino/README.md`); os INSERTs manuais não geram alertas persistidos. Avisos calculados continuam disponíveis."
      ]
    ]
  }
};
const base=process.cwd(); const check=process.argv.includes('--check'); const saida=new Map();
try {
  if(!fs.existsSync(path.join(base,'app.js')))throw Error('Execute a partir da raiz do projeto Insu+.');
  for(const [p,alteracoes] of Object.entries(dados.edits)){
    const full=path.join(base,p);let c=fs.readFileSync(full,'utf8').replace(/\r\n/g,'\n');
    for(const [a,b] of alteracoes){if(!c.includes(a))throw Error('Trecho esperado não encontrado em '+p+'; nenhuma alteração foi gravada.');c=c.replace(a,b);}
    saida.set(p,c);
  }
  for(const [p,c] of Object.entries(dados.new)){if(fs.existsSync(path.join(base,p)))throw Error('Arquivo já existe: '+p+'; nenhuma alteração foi gravada.');saida.set(p,c);}
  for(const [p,c] of saida){if(p.endsWith('.js'))new vm.Script(c,{filename:p});if(p.endsWith('.json'))JSON.parse(c);}
  if(!check)for(const [p,c] of saida){const full=path.join(base,p);fs.mkdirSync(path.dirname(full),{recursive:true});fs.writeFileSync(full,c,'utf8');}
  console.log(check?'Verificação concluída (sem gravar).':'Alterações aplicadas.');for(const p of saida.keys())console.log('  '+p);
}catch(e){console.error(e.message);process.exitCode=1;}
