const express = require("express");
const nhaXuatBan = require("../controllers/nhaxuatban.controller");

const router = express.Router();

router.get("/", nhaXuatBan.findAll);
router.post("/", nhaXuatBan.create);
router.put("/:maNXB", nhaXuatBan.update);
router.delete("/:maNXB", nhaXuatBan.delete);

module.exports = router;
