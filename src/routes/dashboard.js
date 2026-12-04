var express = require('express');
var router = express.Router();
var metaController = require('../controllers/metaController');
var analise = require('../controllers/analiseController');
var gerenciamento = require('../controllers/gerenciamentoController');
var auth = require('../middleware/auth');

// Visão geral: um grupo por vez.
router.get('/tratamentos', auth, metaController.tratamentos);
router.get('/tratamento', auth, metaController.painel);
router.post('/meta', auth, metaController.cadastrarMeta);

router.get('/comparacao', auth, analise.comparacao);
router.get('/detalhes', auth, analise.detalhes);
router.get('/gerenciamento/:tipo', auth, gerenciamento.listar);
router.post('/gerenciamento/:tipo', auth, gerenciamento.criar);
router.patch('/gerenciamento/:tipo/:id', auth, gerenciamento.editar);
module.exports = router;
