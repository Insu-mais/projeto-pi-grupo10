var database = require('../database/config');

async function listar(req, res) {
    try {
        var idCliente = req.usuario && req.usuario.idCliente;
        if (!idCliente) return res.status(400).json({ mensagem: 'Cliente não identificado no token.' });

        // Retorna somente canaviais do cliente do token
        var rows = await database.executar(
            'SELECT id, nome, metaAltura FROM canavial WHERE fk_cliente = ? AND ativo = 1 ORDER BY id ASC',
            [idCliente]
        );

        return res.json(rows || []);
    } catch (err) {
        console.error(err);
        return res.status(500).json({ mensagem: 'Erro ao listar canaviais' });
    }
}

module.exports = { listar };
