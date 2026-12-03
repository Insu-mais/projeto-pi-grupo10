const Auth = (function () {
    function getToken() {
        try {
            const u = localStorage.getItem('usuarioLogado');
            if (u) return JSON.parse(u).token || null;
        } catch (e) { }
        return localStorage.getItem('insup:token') || null;
    }
    function ensure() {
        const t = getToken();
        if (!t) window.location.href = '/login.html';
        return t;
    }
    function getUser() {
        try { return JSON.parse(localStorage.getItem('usuarioLogado') || '{}'); } catch (e) { return null; }
    }
    function logout() { localStorage.removeItem('usuarioLogado'); localStorage.removeItem('insup:token'); window.location.href = '/login.html'; }

    return { getToken, ensure, getUser, logout };
})();

window.Auth = Auth;
