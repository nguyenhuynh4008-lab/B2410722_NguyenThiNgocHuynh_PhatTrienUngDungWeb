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

router.put(
    "/quanly/:maTheoDoiMuon/xuly",
    verifyNhanVien,
    theoDoiMuon.processLoan,
);

// Xác nhận đã thu đủ tiền phạt/bồi thường.
router.put(
    "/quanly/:maTheoDoiMuon/thanhtoan",
    verifyNhanVien,
    theoDoiMuon.confirmPayment,
);

// Xác nhận sách đã sửa xong.
router.put(
    "/quanly/:maTheoDoiMuon/suaxong",
    verifyNhanVien,
    theoDoiMuon.completeRepair,
);

// Độc giả tự gia hạn lượt mượn.
router.put("/:maTheoDoiMuon/giahan", verifyDocGia, theoDoiMuon.renewLoan);

module.exports = router;
