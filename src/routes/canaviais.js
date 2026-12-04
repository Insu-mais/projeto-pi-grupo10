const router=require('express').Router(),auth=require('../middleware/auth'),controller=require('../controllers/canavialController');router.get('/',auth,controller.listar);module.exports=router;
