const express = require("express");
const sach = require("../controllers/sach.controller");

const router = express.Router();

router.get("/", sach.findAll);
router.post("/", sach.create);

router.get("/:maSach", sach.findOne);
router.put("/:maSach", sach.update);

module.exports = router;
