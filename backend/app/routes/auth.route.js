// Nạp Express.
const express = require("express");
// Nạp controller xác thực.
const auth = require("../controllers/auth.controller");
// Nạp middleware kiểm tra đăng nhập độc giả.
const {
    verifyDocGia,
    verifyNhanVien,
    verifyQuanLy,
} = require("../middlewares/auth.middleware");
// Tạo router cho chức năng tài khoản.
const router = express.Router();

// POST /api/auth/dangky: đăng ký độc giả.
router.post("/dangky", auth.register);
// Đăng nhập độc giả.
router.post("/dangnhap", auth.login);
// Phải qua verifyDocGia trước khi được chạy getMe.
router.get("/me", verifyDocGia, auth.getMe);
router.put("/me", verifyDocGia, auth.updateMe);
// Đổi mật khẩu của chính độc giả đang đăng nhập.
router.put("/doimatkhau", verifyDocGia, auth.changePassword);
router.get("/nhanvien/me", verifyNhanVien, auth.getMeNhanVien);
router.post("/nhanvien/dangnhap", auth.loginNhanVien);
// Chỉ tài khoản có chức vụ Quản lý được truy cập.
router.get("/quanly/me", verifyQuanLy, auth.getMeNhanVien);

// Xuất router để app.js sử dụng.
module.exports = router;
