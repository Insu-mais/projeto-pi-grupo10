const test=require('node:test');
const assert=require('node:assert/strict');
const {interpretar}=require('../dat-acqu-ino/ao-vivo');
const {medir}=require('../dat-acqu-ino/medidas');
test('distância física no primeiro campo ou linha única',()=>{assert.equal(interpretar('20.5;123\r\n'),20.5);assert.equal(interpretar('20.5\r\n'),20.5);});
test('distância física no segundo campo quando configurado',()=>assert.equal(interpretar('1;18.2',1),18.2));
test('rejeita entrada inválida',()=>{for(const v of ['','abc','20abc','0','-5','Infinity'])assert.equal(interpretar(v),null);assert.equal(interpretar('20',1),null);});
test('altura da bancada sem incremento aleatório',()=>assert.deepEqual(medir(18.2,40),{distancia:18.2,altura:21.8,referencia:40}));
