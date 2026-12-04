const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const publicDir = path.join(__dirname, '..', 'public');
const read = file => fs.readFileSync(path.join(publicDir, file), 'utf8');

test('comparação mantém os filtros, duas KPIs, cinco colunas e datas brasileiras', async () => {
    const elements = new Map();
    const $ = id => {
        if (!elements.has(id)) elements.set(id, { value: '', textContent: '', hidden: true, dataset: {} });
        return elements.get(id);
    };
    let inicializar, cards, headers, rows;
    const configs = [];
    const pontos = [{ dia: '2026-12-01', altura: 43 }, { dia: '2026-11-30', altura: 40 }];
    const controle = { id: 1, idInsumo: null, insumo: 'Controle', nome: 'Controle', altura: 43, ritmo: 3, ganho: null, progresso: null, pontos };
    const insumo = { id: 2, idInsumo: 2, insumo: 'Insumo A', nome: 'Insumo A', altura: 46, ritmo: 6, ganho: 3, progresso: 50, cv: 2, pontos };
    const resposta = { ciclos: ['2026-11-01'], ciclo: '2026-11-01', modos: [1], modo: 1, acelerado: true, grupos: [controle, insumo], inicio: '2026-11-30', fim: '2026-12-01', dias: 1, maiorGanho: insumo, maiorRitmo: insumo, maiorUniformidade: insumo };
    const Insu = {
        $, fmt: (v, u) => v == null ? '—' : `${v} ${u}`, qs: new URLSearchParams(),
        query: o => new URLSearchParams(o).toString(), session: () => ({}), nav: () => {},
        api: async url => url === '/canaviais' ? [{ id: 1, nome: 'Canavial' }] : resposta,
        options: (el, items, label, value, selected) => { el.value = String(selected ?? items[0]?.id ?? ''); el.items = items; },
        table: (id, h, r) => { headers = h; rows = r; }, kpis: (id, items) => { cards = items; }
    };
    const context = { InsuConclusoes: require('../public/dashboard/js/conclusoes'), Insu, setInterval: () => 0, history: { replaceState() {} }, document: { addEventListener(event, fn) { inicializar = fn; } }, Chart: class { constructor(el, cfg) { configs.push(cfg); } destroy() {} } };
    vm.runInNewContext(read('dashboard/js/insumos-final.js'), context);
    await inicializar();
    assert.equal($('conteudo').hidden, false);
    assert.equal(cards.length, 2);
    assert.equal(headers.join('|'), 'Tratamento|Altura|Crescimento diário|Ganho|Progresso da meta');
    assert.equal(rows[0][3], '—');
    assert.equal(rows[1][3], '3 cm');
    assert.equal($('periodo').textContent, '30/11/2026 a 01/12/2026');
    assert.equal($('ciclo').items[0].nome, '01/11/2026');
    assert.equal(configs[0].data.labels.join('|'), '30/11/2026|01/12/2026');
    assert.equal(configs[0].data.datasets[0].data.join('|'), '40|43');
    assert.equal(configs[1].data.datasets[0].data.join('|'), '3');
    assert.match($('status').textContent, /Demonstração/);
    assert.doesNotMatch($('status').textContent, /1 min real|Math.random/);
});

test('página de detalhes preservada, sem acesso nas telas principais', () => {
    for (const file of ['dash-home.html', 'dash-insumos.html', 'dash-gerenciamento.html', 'dash-suporte.html']) {
        assert.doesNotMatch(read('dashboard/' + file), /href=["'][^"']*dash-detalhes/i);
    }
    assert.doesNotMatch(read('dashboard/js/insumos-final.js'), /dash-detalhes|Maior uniformidade/);
    assert.ok(read('dashboard/dash-detalhes.html').includes('Detalhes do tratamento'));
    assert.match(read('css/dash-base.css'), /\.main\s*\{[^}]*overflow-y:\s*auto/);
});
