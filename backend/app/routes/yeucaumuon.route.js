const express = require("express");
const yeuCauMuon = require("../controllers/yeucaumuon.controller");

const {
    verifyDocGia,
    verifyNhanVien,
} = require("../middlewares/auth.middleware");

const router = express.Router();

// Nhân viên xem yêu cầu của tất cả độc giả.
router.get("/quanly", verifyNhanVien, yeuCauMuon.findAllForStaff);

// Gửi yêu cầu mượn.
router.post("/", verifyDocGia, yeuCauMuon.create);

// Xem các yêu cầu của độc giả đang đăng nhập.
router.get("/", verifyDocGia, yeuCauMuon.findMine);

// Hủy một yêu cầu của chính độc giả.
router.put("/:maYeuCau/huy", verifyDocGia, yeuCauMuon.cancel);

// Nhân viên duyệt hoặc từ chối một yêu cầu.
router.put("/quanly/:maYeuCau/xuly", verifyNhanVien, yeuCauMuon.decide);

// Nhân viên xác nhận giao sách.
router.put("/quanly/:maYeuCau/giaosach", verifyNhanVien, yeuCauMuon.handover);

module.exports = router;
