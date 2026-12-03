var express = require('express');
var router = express.Router();
var dashboardController = require('../controllers/dashboardController');
var metaController = require('../controllers/metaController');
var auth = require('../middleware/auth');

// Rotas já existentes, preservadas para outras telas.
router.get('/kpis', auth, dashboardController.kpis);
router.get('/evolucao', auth, dashboardController.evolucao);
router.get('/resumo', auth, dashboardController.resumo);

// Nova visão geral: um grupo por vez.
router.get('/tratamentos', auth, metaController.tratamentos);
router.get('/tratamento', auth, metaController.painel);
router.post('/meta', auth, metaController.cadastrarMeta);

module.exports = router;
