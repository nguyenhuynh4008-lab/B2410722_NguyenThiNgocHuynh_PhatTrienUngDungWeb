const express = require("express");
const theoDoiMuon = require("../controllers/theodoimuon.controller");

const {
    verifyDocGia,
    verifyNhanVien,
} = require("../middlewares/auth.middleware");

const router = express.Router();

// Nhân viên xem các lượt mượn.
router.get("/quanly", verifyNhanVien, theoDoiMuon.findAllForStaff);

// Nhân viên xác nhận trả sách.
router.put(
    "/quanly/:maTheoDoiMuon/trasach",
    verifyNhanVien,
    theoDoiMuon.returnBook,
);

// Độc giả xem các lượt mượn của mình.
router.get("/", verifyDocGia, theoDoiMuon.findMine);

module.exports = router;
