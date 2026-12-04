const ApiError = require("../api-error");

async function assertCanBorrow(db, maDocGia) {
    // Kiểm tra tài khoản độc giả.
    const reader = await db
        .collection("DocGia")
        .findOne({ MaDocGia: maDocGia }, { projection: { Password: 0 } });

    if (!reader || reader.TrangThai !== "active") {
        throw new ApiError(
            400,
            "Độc giả không tồn tại hoặc tài khoản đã bị khóa",
        );
    }

    const loans = db.collection("TheoDoiMuonSach");

    // Có vụ việc đã ghi nhận nhưng chưa chốt xử lý.
    const pendingCase = await loans.findOne({
        MaDocGia: maDocGia,
        TrangThaiXuLy: "pending",
    });

    if (pendingCase) {
        throw new ApiError(
            409,
            "Tạm dừng mượn: bạn có vụ việc về sách chưa hoàn tất xử lý",
        );
    }

    // Có sách đang mượn và đã vượt hạn trả.
    const overdueLoan = await loans.findOne({
        MaDocGia: maDocGia,
        TrangThai: "borrowing",
        HanTra: { $lt: new Date() },
    });

    if (overdueLoan) {
        throw new ApiError(
            409,
            "Độc giả đang có sách quá hạn, chưa đủ điều kiện mượn thêm.",
        );
    }

    // Có khoản phải thu đã được xác nhận nhưng chưa thanh toán.
    const unpaidLoan = await loans.findOne({
        MaDocGia: maDocGia,
        TrangThaiThanhToan: "unpaid",
        TongTien: { $gt: 0 },
    });

    if (unpaidLoan) {
        throw new ApiError(
            409,
            "Tạm dừng mượn: bạn còn khoản phạt hoặc bồi thường chưa thanh toán",
        );
    }

    return reader;
}

module.exports = assertCanBorrow;
