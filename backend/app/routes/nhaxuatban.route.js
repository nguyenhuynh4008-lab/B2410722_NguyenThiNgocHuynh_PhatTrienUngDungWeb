const express = require("express");
const nhaXuatBan = require("../controllers/nhaxuatban.controller");

const { verifyNhanVien } = require("../middlewares/auth.middleware");

const router = express.Router();

// Xem danh sách không cần đăng nhập.
router.get("/", nhaXuatBan.findAll);

// Các thao tác thay đổi dữ liệu cần quyền nhân viên.
router.post("/", verifyNhanVien, nhaXuatBan.create);
router.put("/:maNXB", verifyNhanVien, nhaXuatBan.update);
router.delete("/:maNXB", verifyNhanVien, nhaXuatBan.delete);

module.exports = router;
