const {test}=require('node:test');
const assert=require('node:assert/strict');
const {alturaSimulada,interpretarSerial,medir,crescerDia,usaArduino}=require('../dat-acqu-ino/medidas');
const {provisionar}=require('../src/models/sensorDemoModel');
test('simulação varia perto de 240 cm',()=>{
    assert.equal(alturaSimulada(()=>0),238);
    assert.equal(alturaSimulada(()=>0.5),240);
    assert.equal(alturaSimulada(()=>0.999),242);
    assert.deepEqual(medir(160,400),{distancia:160,altura:240,referencia:400});
});
test('serial valida formato e calibração',()=>{
    assert.equal(interpretarSerial('160.2;0\r'),160.2);
    for(const v of ['','-2','0','abc','12abc'])assert.equal(interpretarSerial(v),null);
    assert.equal(medir(401,400),null);
    assert.equal(medir(0,400),null);
    assert.equal(medir(160.2,400).altura,239.8);
});
test('provisionamento vinculado e idempotente',async()=>{
    const chamadas=[];let existe=false;
    const conn={execute:async(sql,params)=>{
        chamadas.push([sql,params]);
        if(sql.startsWith('SELECT id FROM cliente'))return [[{id:9}]];
        if(sql.startsWith('SELECT fk_colmo'))return [existe?[{fk_colmo:44}]:[]];
        if(sql.includes('INSERT INTO canavial'))return [{insertId:11}];
        if(sql.includes('INSERT INTO insumo'))return [{insertId:22}];
        if(sql.includes('INSERT INTO amostra'))return [{insertId:33}];
        if(sql.includes('INSERT INTO colmo'))return [{insertId:44}];
        existe=true;return [{affectedRows:1}];
    }};
    assert.equal(await provisionar(conn,9),44);
    assert.deepEqual(chamadas[4][1].slice(0,2),[11,22]);
    assert.deepEqual(chamadas[6][1],[9,44]);
    const antes=chamadas.length;assert.equal(await provisionar(conn,9),44);assert.equal(chamadas.length-antes,2);
});

test('dia simulado: sensor estático e incremento diário plausível',()=>{
 const m=medir(160,400);const a=crescerDia(m,null,()=>0.5);const b=crescerDia(m,a,()=>0.5);
 assert.equal(a.altura,240);assert.equal(b.altura,241.2);assert.equal(b.crescimentoAcumulado,1.2);
});
test('apenas conjunto reservado usa Arduino',()=>{
 assert.equal(usaArduino({padrao:1},'hibrido'),true);assert.equal(usaArduino({padrao:0},'hibrido'),false);assert.equal(usaArduino({padrao:1},'simulado'),false);
});
test('queda física gera alerta e não afeta crescimento',()=>{
 const a={altura:241,alturaReal:240,crescimentoAcumulado:1};const b=crescerDia(medir(165,400),a,()=>0.5);
 assert.equal(b.altura,242.2);assert.equal(b.quedaDetectada,true);
});
test('1000 dias: sem regressão, teto realista, incremento de até 1,8 cm/dia',()=>{
 let a=null;for(let i=0;i<1000;i++){const m=medir(160+Math.sin(i)*5,400);const b=crescerDia(m,a,()=>((i*17)%100)/100);assert.ok(b.altura<=350);if(a){assert.ok(b.altura>=a.altura);assert.ok(b.altura-a.altura<=1.800001);}a={...b,alturaReal:m.altura};}assert.equal(a.altura,350);
});
test('calibração incompatível não grava altura menor',()=>{
 assert.equal(crescerDia(medir(100,300),{altura:320},()=>0.5),null);
});
