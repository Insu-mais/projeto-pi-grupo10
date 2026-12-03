var express = require('express');
var router = express.Router();
var alertaController = require('../controllers/alertaController');
var auth = require('../middleware/auth');

router.get('/', auth, alertaController.listar);
router.patch('/:id/resolver', auth, alertaController.resolver);

module.exports = router;
