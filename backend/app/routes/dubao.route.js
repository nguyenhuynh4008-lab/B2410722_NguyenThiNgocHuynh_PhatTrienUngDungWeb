const express = require("express");
const controller = require("../controllers/dubao.controller");
const { verifyQuanLy } = require("../middlewares/auth.middleware");

const router = express.Router();

router.post("/nhucau", verifyQuanLy, controller.predict);

module.exports = router;
