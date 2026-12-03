document.addEventListener('DOMContentLoaded', function () {
    if (!window.Auth || !window.Auth.ensure()) {
        window.location.href = '../login.html';
        return;
    }
    var usuario = window.Auth.getUser() || {};
    document.getElementById('suporte-cliente').textContent = usuario.nome || 'Cliente';
    document.getElementById('suporte-perfil').textContent = usuario.perfil || '—';
    document.getElementById('suporte-restrito').hidden = false;
    document.getElementById('sair').addEventListener('click', function (event) {
        event.preventDefault();
        window.Auth.logout();
    });
});
