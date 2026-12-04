const router=require('express').Router();const {createTicket}=require('../controllers/serviceDesk');router.post('/tickets',createTicket);module.exports=router;
