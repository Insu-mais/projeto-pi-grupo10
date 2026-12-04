var express = require('express');
var router = express.Router();
var dashboardController = require('../controllers/dashboardController');
var metaController = require('../controllers/metaController');
var analise = require('../controllers/analiseController');
var gerenciamento = require('../controllers/gerenciamentoController');
var auth = require('../middleware/auth');

// Rotas já existentes, preservadas para outras telas.
router.get('/kpis', auth, dashboardController.kpis);
router.get('/evolucao', auth, dashboardController.evolucao);
router.get('/resumo', auth, dashboardController.resumo);

// Nova visão geral: um grupo por vez.
router.get('/tratamentos', auth, metaController.tratamentos);
router.get('/tratamento', auth, metaController.painel);
router.post('/meta', auth, metaController.cadastrarMeta);

router.get('/comparacao', auth, analise.comparacao);
router.get('/detalhes', auth, analise.detalhes);
router.get('/gerenciamento/:tipo', auth, gerenciamento.listar);
router.post('/gerenciamento/:tipo', auth, gerenciamento.criar);
router.patch('/gerenciamento/:tipo/:id', auth, gerenciamento.editar);
module.exports = router;
