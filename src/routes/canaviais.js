const router=require('express').Router(),auth=require('../middleware/auth'),controller=require('../controllers/canavialController');
router.get('/',auth,controller.listar);
router.get('/:id/ao-vivo',auth,controller.aoVivo);
module.exports=router;
