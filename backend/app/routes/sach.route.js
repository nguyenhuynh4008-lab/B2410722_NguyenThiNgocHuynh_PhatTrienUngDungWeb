const express = require("express");
const sach = require("../controllers/sach.controller");

const router = express.Router();

router.get("/", sach.findAll);
router.post("/", sach.create);

module.exports = router;
