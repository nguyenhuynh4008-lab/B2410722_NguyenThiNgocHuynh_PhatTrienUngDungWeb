const express = require("express");
const nhatKy = require("../controllers/nhatky.controller");
const { verifyQuanLy } = require("../middlewares/auth.middleware");

const router = express.Router();

// Chỉ quản lý được truy cập.
router.use(verifyQuanLy);

router.get("/", nhatKy.findAll);

module.exports = router;
