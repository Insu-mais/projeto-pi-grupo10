var usuarioModel = require("../models/usuarioModel");
var jwt = require('jsonwebtoken');
function erroBanco(res, erro) {
    console.error("Erro MySQL:", erro.code || erro.message);
    if (erro.code === "ER_DUP_ENTRY") return res.status(409).json({ mensagem: "E-mail, CNPJ ou razão social já cadastrados." });
    return res.status(500).json({ mensagem: "Erro no banco de dados. Verifique a configuração do servidor." });
}
async function autenticar(req, res) {
    var { emailServer: email, senhaServer: senha } = req.body || {};
    if (typeof email !== "string" || typeof senha !== "string" || !email.trim() || !senha || senha.length > 256) return res.status(400).json({ mensagem: "Informe e-mail e senha válidos." });
    try {
        var usuarios = await usuarioModel.autenticar(email.trim().toLowerCase(), senha);
        if (!usuarios.length) return res.status(401).json({ mensagem: "E-mail ou senha inválidos." });
        var usuario = usuarios[0];
        var secret = process.env.JWT_SECRET;
        var payload = { idUsuario: usuario.id, idCliente: usuario.fk_cliente, nome: usuario.nome, perfil: usuario.perfil };
        var token = jwt.sign(payload, secret, { expiresIn: process.env.JWT_EXPIRES || '8h' });
        usuario.token = token;
        usuario.perfil = usuario.perfil || 'ANALISTA';
        return res.json(usuario);
    } catch (erro) { return erroBanco(res, erro); }
}
async function cadastrar(req, res) {
    var { nomeServer: nome, nomeUsuarioServer: nomeUsuario, cnpjServer: cnpj, emailServer: email, senhaServer: senha } = req.body || {};
    if (typeof nome !== "string" || !nome.trim() || nome.trim().length > 255 || typeof nomeUsuario !== "string" || !nomeUsuario.trim() || nomeUsuario.trim().length > 100 || typeof cnpj !== "string" || !/^\d{14}$/.test(cnpj) || typeof email !== "string" || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || typeof senha !== "string" || senha.length < 8 || senha.length > 256 || !/[A-Z]/.test(senha) || !/[a-z]/.test(senha) || !/[0-9]/.test(senha) || !/[^A-Za-z0-9\s]/.test(senha)) return res.status(400).json({ mensagem: "Informe nome completo, razão social, CNPJ de 14 dígitos, e-mail válido e senha com todos os requisitos." });
    try { return res.status(201).json(await usuarioModel.cadastrar(nome.trim(), cnpj, email.trim().toLowerCase(), senha, nomeUsuario.trim(), 'ADMIN')); }
    catch (erro) { return erroBanco(res, erro); }
}
module.exports = { autenticar, cadastrar };
