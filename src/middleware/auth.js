const jwt = require('jsonwebtoken');
const db = require('../database/config');

module.exports = async function (req, res, next) {
    const auth = req.headers.authorization;
    if (typeof auth !== 'string' || !auth.startsWith('Bearer ')) {
        return res.status(401).json({ mensagem: 'Token ausente' });
    }

    // O login usa fallback quando JWT_SECRET não existe.
    // Para evitar mismatch e gerar 401 logo após o login,
    // o middleware também deve usar o mesmo fallback.
    const secret = process.env.JWT_SECRET || 'insup-secret-dev';

    let payload;
    try {
        payload = jwt.verify(auth.slice(7), secret, { algorithms: ['HS256'] });
    } catch {
        return res.status(401).json({ mensagem: 'Token inválido' });
    }

    if (
        !Number.isSafeInteger(Number(payload.idUsuario)) ||
        !Number.isSafeInteger(Number(payload.idCliente)) ||
        Number(payload.idUsuario) <= 0 ||
        Number(payload.idCliente) <= 0
    ) {
        return res.status(401).json({ mensagem: 'Sessão inválida' });
    }

    try {
        const [u] = await db.executar(
            'SELECT u.id AS idUsuario, u.fk_cliente AS idCliente, u.nome, u.perfil FROM usuario u JOIN cliente c ON c.id=u.fk_cliente WHERE u.id=? AND u.fk_cliente=? AND u.ativo=1 AND c.ativo=1',
            [payload.idUsuario, payload.idCliente]
        );

        if (!u) return res.status(401).json({ mensagem: 'Conta inativa ou inexistente' });

        req.usuario = u;
        return next();
    } catch (e) {
        console.error(e.code || e.message);
        return res.status(503).json({ mensagem: 'Não foi possível validar a sessão.' });
    }
};
