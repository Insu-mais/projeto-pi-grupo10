document.addEventListener('DOMContentLoaded', async () => {
    // ensure logged
    Auth.ensure();

    // Repaginação do header: nome do usuário/cliente logado
    try {
        const u = window.Auth && window.Auth.getUser ? window.Auth.getUser() : null;
        const nome = u && u.nome ? String(u.nome) : null;
        const elNome = document.getElementById('dash-usuario-nome');
        if (elNome && nome) elNome.textContent = nome;
        const elCliente = document.getElementById('dash-usuario-cliente');
        if (elCliente && nome) elCliente.textContent = nome;
        const elPerfil = document.getElementById('dash-usuario-perfil');
        const perfil = u && u.perfil ? String(u.perfil) : null;
        if (elPerfil && perfil) elPerfil.textContent = perfil;
    } catch (e) { }

    const params = new URLSearchParams(window.location.search);
    const getCanavialFromUrl = () => {
        const v = params.get('canavial');
        const n = Number(v);
        return Number.isFinite(n) && n > 0 ? n : null;
    };

    const canavialSelect = document.getElementById('select-canavial');

    function setCanavialSelect(lista, selecionadoId) {
        if (!canavialSelect) return;
        canavialSelect.innerHTML = '';
        (lista || []).forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.textContent = c.nome ? `${c.nome}` : `Canavial ${c.id}`;
            canavialSelect.appendChild(opt);
        });

        if (selecionadoId) {
            canavialSelect.value = String(selecionadoId);
        } else if (canavialSelect.options.length) {
            canavialSelect.value = canavialSelect.options[0].value;
        }
    }

    if (canavialSelect) {
        canavialSelect.addEventListener('change', () => {
            const v = Number(canavialSelect.value);
            if (!Number.isFinite(v) || v <= 0) return;
            window.location.search = `?canavial=${encodeURIComponent(v)}`;
        });
    }

    async function renderAll(canavial) {
        // KPIs
        try {
            const kpis = await window.API.fetchKpis(canavial);
            document.getElementById('kpi-lider-name').textContent = (kpis.insumoLider && kpis.insumoLider.nome) ? kpis.insumoLider.nome : '—';
            if (kpis.insumoLider && kpis.insumoLider.semControle) {
                document.getElementById('kpi-lider-desc').textContent = 'Sem amostra controle';
            } else if (kpis.insumoLider && kpis.insumoLider.ganhoCm !== null && kpis.insumoLider.ganhoCm !== undefined) {
                document.getElementById('kpi-lider-desc').textContent = `${kpis.insumoLider.ganhoCm} cm`;
            } else {
                document.getElementById('kpi-lider-desc').textContent = '';
            }
            document.getElementById('kpi-colmos-meta').textContent = `${kpis.colmosNaMeta.atingiram || 0} de ${kpis.colmosNaMeta.total || 0}`;
            const ganhoDesc = document.getElementById('kpi-ganho-desc');
            if (ganhoDesc) ganhoDesc.textContent = 'atingiram a meta';
            document.getElementById('kpi-alertas').textContent = kpis.alertasAbertos || 0;
            document.getElementById('kpi-sensores').textContent = `${kpis.sensores.comLeituraRecente || 0} de ${kpis.sensores.total || 0}`;
            document.getElementById('badge-demo').style.display = kpis.temDadosSimulados ? 'inline-block' : 'none';
        } catch (e) {
            console.error(e);
        }

        // Evolução -> charts + bar chart
        try {
            const evo = await window.API.fetchEvolucao(canavial);
            if (evo) {
                // limpa possíveis instâncias anteriores
                const canvasLine = document.getElementById('grafico-produtividade');
                const existingLine = canvasLine && typeof Chart !== 'undefined' ? Chart.getChart(canvasLine) : null;
                if (existingLine) existingLine.destroy();

                window.DashCharts.createLine('grafico-produtividade', evo.metaAltura, evo.series);

                const resumo = await window.API.fetchResumo(canavial);
                const labels = resumo.map(r => r.insumo);
                const vals = resumo.map(r => r.alturaMax || 0);
                const canvasBar = document.getElementById('grafico-colmo');
                const existingBar = canvasBar && typeof Chart !== 'undefined' ? Chart.getChart(canvasBar) : null;
                if (existingBar) existingBar.destroy();
                window.DashCharts.createBar('grafico-colmo', labels, vals);

                // render table
                renderResumoTable(resumo);
            }
        } catch (e) {
            console.error(e);
        }

        // Load alerts
        try { window.AlertsUI.load(canavial); } catch (e) { }
    }

    function renderResumoTable(resumo) {
        const wrap = document.getElementById('resumo-table-wrap');
        const loading = document.getElementById('resumo-loading');
        if (!wrap) return;
        if (loading) loading.remove();

        if (!resumo || !Array.isArray(resumo) || resumo.length === 0) {
            wrap.innerHTML = '<p class="resumo-loading">Sem dados no período.</p>';
            return;
        }

        const rows = resumo.map(r => {
            const controleText = r.controle === true ? 'Controle' : 'Tratamento';
            const ganho = (r.ganhoSobreControle === null || r.ganhoSobreControle === undefined) ? '—' : r.ganhoSobreControle;
            const cmDia = (r.cmPorDia === null || r.cmPorDia === undefined) ? '—' : r.cmPorDia;
            return `
                <tr>
                    <td>${escapeHtml(r.insumo)}</td>
                    <td>${escapeHtml(controleText)}</td>
                    <td>${r.colmos ?? 0}</td>
                    <td>${r.alturaMin ?? '—'} <span style="color:#617469;font-size:11px">cm</span> - ${r.alturaMax ?? '—'} <span style="color:#617469;font-size:11px">cm</span></td>
                    <td>${escapeHtml(String(ganho))}</td>
                    <td>${escapeHtml(String(cmDia))}</td>
                    <td>${(r.colmosNaMeta && r.colmosNaMeta.total !== undefined) ? `${r.colmosNaMeta.atingiram} de ${r.colmosNaMeta.total}` : r.colmosNaMeta ?? '—'}</td>
                </tr>`;
        }).join('');

        wrap.innerHTML = `
            <table class="resumo-table">
                <thead>
                    <tr>
                        <th>Insumo</th>
                        <th>Controle</th>
                        <th>Colmos</th>
                        <th>Altura (min-max)</th>
                        <th>Ganho sobre controle</th>
                        <th>cm/dia</th>
                        <th>Colmos na meta</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>`;
    }

    function escapeHtml(str) {
        return String(str)
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#039;');
    }

    // carregar lista de canaviais e renderizar
    const showNoData = () => {
        const kpiLider = document.getElementById('kpi-lider-name');
        if (kpiLider) kpiLider.textContent = '—';
        const kpiGanhoDesc = document.getElementById('kpi-ganho-desc');
        if (kpiGanhoDesc) kpiGanhoDesc.textContent = '';
        const kpiColmos = document.getElementById('kpi-colmos-meta');
        if (kpiColmos) kpiColmos.textContent = '—';
        const kpiAlertas = document.getElementById('kpi-alertas');
        if (kpiAlertas) kpiAlertas.textContent = '0';
        const kpiSensores = document.getElementById('kpi-sensores');
        if (kpiSensores) kpiSensores.textContent = '0';

        const wrap = document.getElementById('resumo-table-wrap');
        if (wrap) wrap.innerHTML = '<p class="resumo-loading">Sem dados para exibir.</p>';

        const alerts = document.getElementById('alerts-list');
        if (alerts) alerts.innerHTML = '<p class="resumo-loading">Sem alertas para exibir.</p>';

        const badge = document.getElementById('badge-demo');
        if (badge) badge.style.display = 'none';
    };

    try {
        const canaviais = await window.API.fetchCanaviais();
        const selecionado = getCanavialFromUrl();

        const idExiste = (id) => (canaviais || []).some(c => Number(c.id) === Number(id));
        const idEscolhido = (selecionado && idExiste(selecionado)) ? selecionado
            : (canaviais && canaviais.length ? canaviais[0].id : null);

        setCanavialSelect(canaviais || [], idEscolhido);

        if (idEscolhido) {
            renderAll(idEscolhido);
        } else {
            showNoData();
        }
    } catch (e) {
        // não renderiza com "id fixo" (evita 404/“Canavial não encontrado”)
        const selecionado = getCanavialFromUrl();
        if (selecionado) {
            // ainda assim, só renderiza se existir no URL (melhor que default=1)
            setCanavialSelect([{ id: selecionado, nome: `Canavial ${selecionado}` }], selecionado);
            renderAll(selecionado);
        } else {
            showNoData();
        }
    }
});
