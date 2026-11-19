const express = require("express");
const docGia = require("../controllers/docgia.controller");

const { verifyNhanVien } = require("../middlewares/auth.middleware");

const router = express.Router();

// Tất cả API trong router này đều dành cho nhân viên.
router.use(verifyNhanVien);

// Xem danh sách hoặc tìm kiếm.
router.get("/", docGia.findAll);

// Xem chi tiết theo mã.
router.get("/:maDocGia", docGia.findOne);

// Khóa hoặc mở khóa.
router.put("/:maDocGia/trangthai", docGia.updateStatus);

module.exports = router;
