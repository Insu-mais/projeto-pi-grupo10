var database = require("../database/config");
var crypto = require("crypto");
var sensorDemo = require("./sensorDemoModel");
var scrypt = require("util").promisify(crypto.scrypt);
async function gerarHash(senha) {
    var salt = crypto.randomBytes(16).toString("hex");
    var hash = await scrypt(senha, salt, 64);
    return `scrypt:${salt}:${hash.toString("hex")}`;
}
async function autenticar(email, senha) {
    var linhas = await database.executar(
        "SELECT u.id, u.email, u.senhaHash, u.fk_cliente, u.perfil, u.nome, u.nome AS nomeUsuario, c.razaoSocial FROM usuario u JOIN cliente c ON c.id = u.fk_cliente WHERE u.email = ? AND u.ativo=1 AND c.ativo=1",
        [email]
    );
    if (!linhas.length) return [];
    var usuario = linhas[0];
    var partes = usuario.senhaHash.split(":");
    if (partes.length !== 3 || partes[0] !== "scrypt" || !/^[a-f0-9]{128}$/.test(partes[2])) return [];
    var hash = await scrypt(senha, partes[1], 64);
    if (!crypto.timingSafeEqual(hash, Buffer.from(partes[2], "hex"))) return [];
    delete usuario.senhaHash;
    return [usuario];
}

async function cadastrar(nome, cnpj, email, senha, nomeUsuario, perfil) {
    var hash = await gerarHash(senha);
    var nomeFinalUsuario = nomeUsuario || nome;
    var perfilFinal = perfil || 'ANALISTA';
    var conexao = await database.pool.getConnection();
    try {
        await conexao.beginTransaction();
        var [cliente] = await conexao.execute(
            "INSERT INTO cliente (razaoSocial, cnpj) VALUES (?, ?)",
            [nome, cnpj]
        );
        var [usuario] = await conexao.execute(
            "INSERT INTO usuario (fk_cliente, nome, email, senhaHash, perfil) VALUES (?, ?, ?, ?, ?)",
            [cliente.insertId, nomeFinalUsuario, email, hash, perfilFinal]
        );
        await sensorDemo.provisionar(conexao, cliente.insertId);
        await conexao.commit();
        return { id: usuario.insertId };
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

module.exports = { autenticar, cadastrar, gerarHash };
