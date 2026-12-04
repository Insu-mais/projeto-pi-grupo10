// Comparação: preserva os dados e cálculos da API; simplifica somente a exibição.
document.addEventListener('DOMContentLoaded', async () => {
    const { $, fmt, qs, query, api, options, nav, session, table, kpis } = Insu;
    if (!session()) return;

    let version = 0;
    let charts = [];
    const cores = ['#176945', '#285eaa', '#9a580b', '#7641a0', '#a83b65', '#21777c'];
    const tracos = [[], [7, 3], [2, 3], [9, 3, 2, 3]];
    const dataBR = valor => {
        if (!valor) return '—';
        const partes = String(valor).match(/^(\d{4})-(\d{2})-(\d{2})/);
        return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : String(valor);
    };
    const groupLabel = g => g.nome === g.insumo ? g.insumo : `${g.insumo} · ${g.nome}`;

    function clear() {
        charts.forEach(c => c.destroy());
        charts = [];
        $('conteudo').hidden = true;
    }

    function renderGraficos(grupos) {
        if (typeof Chart === 'undefined') {
            $('status').textContent += ' Chart.js indisponível.';
            return;
        }
        // Ordena pelas datas ISO antes de formatar, para manter a ordem cronológica.
        const labels = [...new Set(grupos.flatMap(g => g.pontos.map(p => p.dia)))].sort();
        const tratamentos = grupos.filter(g => g.idInsumo !== null);
        const indice = g => tratamentos.indexOf(g);
        const color = g => g.idInsumo === null ? '#505b64' : cores[indice(g) % cores.length];
        const opts = { responsive: true, maintainAspectRatio: false, locale: 'pt-BR' };
        const fonte = { size: 12 };
        const eixo = { ticks: { color: '#40534a', font: fonte }, grid: { color: '#e1e9e4' } };
        charts.push(new Chart($('evolucao'), {
            type: 'line',
            data: {
                labels: labels.map(dataBR),
                datasets: grupos.map(g => ({
                    label: groupLabel(g),
                    data: labels.map(d => g.pontos.find(p => p.dia === d)?.altura ?? null),
                    borderColor: color(g), backgroundColor: color(g), borderWidth: 2.5,
                    borderDash: g.idInsumo === null ? [6, 4] : tracos[indice(g) % tracos.length],
                    pointStyle: g.idInsumo === null ? 'rect' : ['circle', 'triangle', 'rectRot'][indice(g) % 3],
                    spanGaps: false, pointRadius: 3
                }))
            },
            options: {
                ...opts,
                plugins: { legend: { labels: { color: '#243b2e', font: fonte, usePointStyle: true, boxWidth: 9 } } },
                scales: { x: { ...eixo, ticks: { ...eixo.ticks, maxTicksLimit: 7 } }, y: { ...eixo, title: { display: true, text: 'Altura (cm)', color: '#40534a' } } }
            }
        }));
        const ganhos = grupos.filter(g => g.ganho !== null);
        charts.push(new Chart($('ganho'), {
            type: 'bar',
            data: { labels: ganhos.map(groupLabel), datasets: [{ label: 'Ganho (cm)', data: ganhos.map(g => g.ganho), backgroundColor: ganhos.map(color) }] },
            options: {
                ...opts, indexAxis: 'y', plugins: { legend: { display: false } },
                scales: { x: { ...eixo, beginAtZero: true, title: { display: true, text: 'Ganho (cm)', color: '#40534a' } }, y: { ...eixo, grid: { display: false } } }
            }
        }));
    }

    async function load(reset = false) {
        const v = ++version;
        clear();
        $('status').textContent = 'Carregando tratamentos...';
        if (!$('canavial').value) {
            $('status').textContent = 'Nenhum canavial cadastrado.';
            return;
        }
        try {
            const canavial = $('canavial').value;
            const p = await api('/dashboard/comparacao?' + query({ canavial, ciclo: reset ? null : $('ciclo').value, modo: reset ? null : $('modo').value }));
            if (v !== version) return;
            options($('ciclo'), p.ciclos.map(x => ({ id: x, nome: dataBR(x) })), undefined, undefined, p.ciclo);
            options($('modo'), p.modos.map(x => ({ id: x, nome: x ? 'Demonstração' : 'Medições reais' })), undefined, undefined, p.modo);
            nav(canavial);
            history.replaceState(null, '', '?' + query({ canavial, ciclo: p.ciclo, modo: p.modo }));
            const grupos = p.grupos;
            if (!grupos.length) {
                $('status').textContent = 'Nenhum tratamento disponível neste ciclo.';
                return;
            }
            $('conteudo').hidden = false;
            $('status').textContent = (p.modo ? 'Demonstração. ' : '') + (p.controleAmbiguo ? 'É necessário um único grupo de controle comparável. ' : '') + (!p.dias ? 'Sem dois dias de cobertura integral em comum.' : '');
            kpis('kpis', [
                ['Maior ganho sobre controle', p.maiorGanho ? groupLabel(p.maiorGanho) : '—', p.maiorGanho ? `${fmt(p.maiorGanho.ganho, 'cm')} de diferença de crescimento vs. controle` : 'Sem controle comparável ou intervalo comum'],
                ['Maior crescimento diário', p.maiorRitmo ? groupLabel(p.maiorRitmo) : '—', p.maiorRitmo ? `${fmt(p.maiorRitmo.ritmo, 'cm/dia')} de variação média no período comum` : 'Sem histórico suficiente no período comum']
            ]);
            $('periodo').textContent = p.inicio && p.fim ? `${dataBR(p.inicio)} a ${dataBR(p.fim)}` : 'Sem intervalo comum suficiente';
            table('tabela', ['Tratamento', 'Altura', 'Crescimento diário', 'Ganho', 'Progresso da meta'], grupos.map(g => [groupLabel(g), fmt(g.altura, 'cm'), fmt(g.ritmo, 'cm/dia'), fmt(g.ganho, 'cm'), fmt(g.progresso, '%')]));
            const conclusao = InsuConclusoes.comparacao(p);
            $('conclusao-comparacao').textContent = conclusao.texto;
            $('conclusao-comparacao').dataset.estado = conclusao.estado;
            renderGraficos(grupos);
        } catch (e) {
            if (v === version) $('status').textContent = e.message;
        }
    }

    try {
        const rows = await api('/canaviais');
        options($('canavial'), rows, undefined, undefined, qs.get('canavial'));
        if (qs.get('ciclo')) options($('ciclo'), [{ id: qs.get('ciclo'), nome: dataBR(qs.get('ciclo')) }]);
        if (qs.get('modo') !== null) options($('modo'), [{ id: qs.get('modo'), nome: qs.get('modo') }]);
        await load();
    } catch (e) { $('status').textContent = e.message; }
    $('canavial').onchange = () => load(true);
    $('ciclo').onchange = () => { $('modo').replaceChildren(); load(); };
    $('modo').onchange = () => load();
    $('atualizar').onclick = () => load();
    setInterval(() => { if (!document.hidden) load(); }, 60000);
});
