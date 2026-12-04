var express = require("express");
var router = express.Router();

var serviceDeskController = require("../controllers/serviceDesk");

router.post("/tickets", function (req, res) {
    serviceDeskController.createTicket(req, res);
});

module.exports = router;