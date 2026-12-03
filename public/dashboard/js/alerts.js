const AlertsUI = (function () {
    const containerId = 'alerts-list';

    async function load(canavial) {
        const wrap = document.getElementById(containerId);
        if (!wrap) return;
        wrap.innerHTML = '<p>Carregando alertas...</p>';
        try {
            const rows = await window.API.fetchAlertas(canavial, 'ABERTO');
            if (!rows || !rows.length) { wrap.innerHTML = '<p>Sem alertas abertos.</p>'; return; }
            const list = document.createElement('div');
            rows.forEach(r => {
                const item = document.createElement('div'); item.className = 'alert-item';
                item.innerHTML = `<div class="alert-meta"><strong>${r.tipo}</strong> · ${new Date(r.dtGerado).toLocaleString()}</div><div class="alert-msg">${r.mensagem}</div>`;
                const btn = document.createElement('button'); btn.textContent = 'Resolver'; btn.onclick = async () => { btn.disabled = true; try { await window.API.resolverAlerta(r.id); item.classList.add('resolved'); btn.textContent = 'Resolvido'; setTimeout(() => item.remove(), 600); } catch (e) { alert('Erro ao resolver alerta'); btn.disabled = false; } };
                item.appendChild(btn);
                list.appendChild(item);
            });
            wrap.innerHTML = ''; wrap.appendChild(list);
        } catch (err) { wrap.innerHTML = '<p>Erro ao carregar alertas</p>'; }
    }

    return { load };
})();

window.AlertsUI = AlertsUI;
