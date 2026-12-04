const test = require('node:test');
const assert = require('node:assert/strict');
const { visaoGeral, comparacao } = require('../public/dashboard/js/conclusoes');
test('sem leitura atual, não promete atingir meta', () => {
    assert.equal(visaoGeral({metricas:{status:'SEM_DADOS',progresso:null}}).estado,'atencao');
});
test('projeção abaixo do objetivo é aviso, mesmo acima do planejado', () => {
    const r=visaoGeral({metricas:{status:'ACIMA',progresso:50,projetada:90,alvo:100,restantes:3}});
    assert.equal(r.estado,'atencao'); assert.match(r.texto,/10 cm abaixo/);
});
test('meta vencida não é apresentada como projeção', () => {
    assert.match(visaoGeral({metricas:{status:'PRAZO_VENCIDO',progresso:50}}).texto,/prazo terminou/);
});
test('ganho negativo não indica superioridade', () => {
    assert.match(comparacao({dias:2,maiorGanho:{nome:'A',insumo:'A',ganho:-2}}).texto,/Nenhum insumo superou/);
});
test('sem controle ou datas comuns, informa limitação', () => {
    assert.match(comparacao({dias:2,controleAmbiguo:true}).texto,/Não há grupo/);
    assert.match(comparacao({dias:0}).texto,/datas comuns/);
});
test('empate positivo informa ambos os insumos', () => {
    const a={idInsumo:1,insumo:'A',nome:'A',ganho:4},b={idInsumo:2,insumo:'B',nome:'B',ganho:4};
    assert.match(comparacao({dias:2,maiorGanho:a,grupos:[a,b]}).texto,/A, B/);
});
