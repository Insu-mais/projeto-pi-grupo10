var jwt = require('jsonwebtoken');
// Middleware simples para validar JWT e popular req.usuario
// Se não houver token, responde 401
module.exports = function (req, res, next) {
    var auth = req.headers['authorization'] || req.headers['Authorization'];
    if (!auth || typeof auth !== 'string' || !auth.startsWith('Bearer ')) return res.status(401).json({ mensagem: 'Token ausente' });
    var token = auth.split(' ')[1];
    try {
        var secret = process.env.JWT_SECRET || 'insup-secret-dev';
        var payload = jwt.verify(token, secret);
        // Esperamos payload com { idUsuario, idCliente, nome, perfil? }
        req.usuario = payload;
        return next();
    } catch (err) {
        return res.status(401).json({ mensagem: 'Token inválido' });
    }
};
