// Camada simples de comunicação com a API do servidor
const API = (function () {
    function getToken() {
        try {
            const u = localStorage.getItem('usuarioLogado');
            if (u) {
                const obj = JSON.parse(u);
                if (obj && obj.token) return obj.token;
            }
        } catch (e) { }
        // fallback
        return localStorage.getItem('insup:token') || null;
    }

    async function request(path, opts = {}) {
        const headers = opts.headers || {};
        headers['Content-Type'] = 'application/json';
        const token = getToken();
        if (token) headers['Authorization'] = 'Bearer ' + token;
        const res = await fetch(path, Object.assign({}, opts, { headers }));
        if (res.status === 401) {
            // redirect to login
            localStorage.removeItem('usuarioLogado');
            window.location.href = '/login.html';
            throw new Error('Não autorizado');
        }
        const body = await res.json().catch(() => null);
        if (!res.ok) throw body || new Error('Erro na API');
        return body;
    }

    return {
        fetchKpis: (canavial) => request('/dashboard/kpis?canavial=' + encodeURIComponent(canavial || ''), { method: 'GET' }),
        fetchEvolucao: (canavial) => request('/dashboard/evolucao?canavial=' + encodeURIComponent(canavial || ''), { method: 'GET' }),
        fetchResumo: (canavial) => request('/dashboard/resumo?canavial=' + encodeURIComponent(canavial || ''), { method: 'GET' }),
        fetchAlertas: (canavial, status = 'ABERTO') => request('/alertas?canavial=' + encodeURIComponent(canavial || '') + '&status=' + encodeURIComponent(status), { method: 'GET' }),
        resolverAlerta: (id) => request('/alertas/' + encodeURIComponent(id) + '/resolver', { method: 'PATCH' }),
        fetchCanaviais: () => request('/canaviais', { method: 'GET' })
    };
})();

window.API = API;
