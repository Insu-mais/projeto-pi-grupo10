var database=require('../database/config');
async function listar(req,res){try{const id=req.usuario?.idCliente;if(!id)return res.status(400).json({mensagem:'Cliente não identificado no token.'});return res.json(await database.executar('SELECT id, nome, metaAltura FROM canavial WHERE fk_cliente = ? AND ativo = 1 ORDER BY id ASC',[id]));}catch(e){console.error(e);return res.status(500).json({mensagem:'Erro ao listar canaviais'});}}
module.exports={listar};
