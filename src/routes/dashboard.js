var express = require('express');
var router = express.Router();
var dashboardController = require('../controllers/dashboardController');
var auth = require('../middleware/auth');

router.get('/kpis', auth, dashboardController.kpis);
router.get('/evolucao', auth, dashboardController.evolucao);
router.get('/resumo', auth, dashboardController.resumo);

module.exports = router;
