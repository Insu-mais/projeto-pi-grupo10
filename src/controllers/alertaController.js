var database = require('../database/config');

async function listar(req, res) {
    try {
        var idCliente = req.usuario && req.usuario.idCliente;
        var canavial = req.query.canavial ? Number(req.query.canavial) : null;
        var status = (req.query.status || 'ABERTO').toUpperCase();
        if (!idCliente) return res.status(400).json({ mensagem: 'Cliente não identificado no token.' });

        var params = [idCliente];
        var whereCan = '';
        if (canavial) { whereCan = 'AND am.fk_canavial = ?'; params.push(canavial); }
        var whereStatus = '';
        if (status !== 'ALL') { whereStatus = 'AND al.status = ?'; params.push(status); }

        var rows = await database.executar(`
            SELECT al.id, al.tipo, al.mensagem, al.status, al.dtGerado, al.dtResolvido,
                   c.id AS colmoId, c.identificacao AS colmoIdent, am.id AS amostraId, am.nome AS amostraNome
            FROM alerta al
            JOIN colmo c ON c.id = al.fk_colmo
            JOIN amostra am ON am.id = c.fk_amostra
            JOIN canavial can ON can.id = am.fk_canavial
            JOIN cliente cli ON cli.id = can.fk_cliente
            WHERE cli.id = ? ${whereCan} ${whereStatus}
            ORDER BY al.dtGerado DESC
        `, params);

        return res.json(rows);
    } catch (err) {
        console.error(err);
        return res.status(500).json({ mensagem: 'Erro ao listar alertas' });
    }
}

async function resolver(req, res) {
    try {
        var idCliente = req.usuario && req.usuario.idCliente;
        var idAlerta = Number(req.params.id);
        if (!idCliente) return res.status(400).json({ mensagem: 'Cliente não identificado no token.' });
        if (!idAlerta) return res.status(400).json({ mensagem: 'ID do alerta inválido' });
        var perfil = (req.usuario && req.usuario.perfil) ? String(req.usuario.perfil).toUpperCase() : 'ANALISTA';
        // Permissão: somente ADMIN e GESTOR resolvem alertas
        if (perfil !== 'ADMIN' && perfil !== 'GESTOR') {
            return res.status(403).json({ mensagem: 'Sem permissão para resolver alertas.' });
        }

        // Atualiza somente se o alerta pertence ao cliente
        var upd = await database.executar(`
            UPDATE alerta al
            SET al.status = 'RESOLVIDO', al.dtResolvido = NOW()
            WHERE al.id = ? AND EXISTS (
                SELECT 1 FROM colmo c JOIN amostra am ON am.id = c.fk_amostra JOIN canavial ca ON ca.id = am.fk_canavial JOIN cliente cli ON cli.id = ca.fk_cliente WHERE cli.id = ? AND c.id = al.fk_colmo
            )
        `, [idAlerta, idCliente]);

        if (upd.affectedRows && upd.affectedRows > 0) return res.json({ ok: true });
        return res.status(404).json({ mensagem: 'Alerta não encontrado para este cliente' });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ mensagem: 'Erro ao resolver alerta' });
    }
}

module.exports = { listar, resolver };
