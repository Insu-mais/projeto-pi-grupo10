const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular, media, intervalos, DIA } = require('../src/controllers/metaCalculos');
const meta = { alturaInicial:120, alturaMeta:180, inicio:0, limite:30*DIA };
const close = (x,y)=>assert.ok(Math.abs(x-y)<1e-8, `${x} != ${y}`);
test('meta abaixo do esperado: 25%, 1.5 cm/dia, projeção 165 cm',()=>{
    const r=calcular(meta,135,10*DIA,10*DIA);
    close(r.progresso,25);close(r.esperado,100/3);close(r.ritmo,1.5);close(r.necessario,2);close(r.ritmoRestante,2.25);close(r.projetada,165);assert.equal(r.status,'ABAIXO');
});
test('acima do esperado',()=>assert.equal(calcular(meta,150,10*DIA,10*DIA).status,'ACIMA'));
test('dentro da tolerância de 2 pontos percentuais',()=>assert.equal(calcular(meta,140.6,10*DIA,10*DIA).status,'DENTRO'));
test('meta alcançada antes do prazo',()=>assert.equal(calcular(meta,180,15*DIA,15*DIA).status,'ATINGIDA'));
test('prazo vencido: sem extrapolar leituras posteriores',()=>{const r=calcular(meta,170,35*DIA,30*DIA);assert.equal(r.status,'PRAZO_VENCIDO');close(r.restantes,0);assert.equal(r.ritmoRestante,null);});
test('meta atingida no prazo',()=>assert.equal(calcular(meta,185,35*DIA,30*DIA).status,'ATINGIDA_NO_PRAZO'));
test('ausência de dados não é zero',()=>{const r=calcular(meta,null,10*DIA,10*DIA);assert.equal(r.status,'SEM_DADOS');assert.equal(r.progresso,null);assert.equal(r.projetada,null);});
test('sem dividir por zero no início',()=>{const r=calcular(meta,120,0,0);assert.equal(r.progresso,0);assert.equal(r.ritmo,null);assert.equal(r.projetada,null);});
test('sem meta',()=>assert.equal(calcular(null,135,10*DIA,10*DIA),null));
test('intervalo sem leituras usa duração real',()=>{const r=intervalos([{ts:0,altura:120},{ts:3*DIA,altura:126}]);close(r[0].ritmo,2);});
test('média por colmo e grupo vazio',()=>{close(media([130,140,135]),135);assert.equal(media([]),null);});
