const express = require("express");
const sach = require("../controllers/sach.controller");

const { verifyNhanVien } = require("../middlewares/auth.middleware");

const router = express.Router();

// Tra cứu sách không cần đăng nhập.
router.get("/", sach.findAll);
router.get("/:maSach", sach.findOne);

// Thêm và cập nhật sách cần quyền nhân viên.
router.post("/", verifyNhanVien, sach.create);
router.put("/:maSach", verifyNhanVien, sach.update);
router.delete("/:maSach", verifyNhanVien, sach.delete);
module.exports = router;
