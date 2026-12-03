var express = require('express');
var router = express.Router();
var auth = require('../middleware/auth');
var canavialController = require('../controllers/canavialController');

// GET /canaviais -> lista canaviais do cliente do token
router.get('/', auth, canavialController.listar);

module.exports = router;
