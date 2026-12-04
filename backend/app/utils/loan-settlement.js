const ApiError = require("../api-error");
const policy = require("../config/loan-policy");

// Tính tiền phạt quá hạn.
function calculateOverdueFine(days) {
    if (!Number.isSafeInteger(days) || days < 0) {
        throw new ApiError(400, "Số ngày quá hạn không hợp lệ");
    }

    return Math.min(days * policy.MucPhatMoiNgay, policy.TranPhatQuaHan);
}

// Chuẩn bị dữ liệu xử lý của một lượt mượn.
function buildSettlement({
    TinhTrangSach,
    SoNgayQuaHan,
    DonGiaTinhBoiThuong,
    NgungChoMuon = false,
    GhiChuXuLy = "",
}) {
    const allowedConditions = ["normal", "damaged", "unusable", "lost"];

    if (!allowedConditions.includes(TinhTrangSach)) {
        throw new ApiError(400, "Tình trạng sách không hợp lệ");
    }

    if (!Number.isSafeInteger(DonGiaTinhBoiThuong) || DonGiaTinhBoiThuong < 0) {
        throw new ApiError(400, "Đơn giá tính bồi thường không hợp lệ");
    }

    if (typeof NgungChoMuon !== "boolean") {
        throw new ApiError(400, "Lựa chọn ngừng cho mượn không hợp lệ");
    }

    if (TinhTrangSach !== "damaged" && NgungChoMuon) {
        throw new ApiError(400, "Chỉ sách hỏng sửa được mới chọn ngừng để sửa");
    }

    if (typeof GhiChuXuLy !== "string" || GhiChuXuLy.trim().length > 1000) {
        throw new ApiError(400, "Ghi chú phải là chuỗi, tối đa 1000 ký tự");
    }

    if (TinhTrangSach !== "normal" && !GhiChuXuLy.trim()) {
        throw new ApiError(
            400,
            "Vui lòng ghi rõ tình trạng hư hỏng hoặc mất sách",
        );
    }

    const lateFee = calculateOverdueFine(SoNgayQuaHan);
    let compensation = 0;

    if (TinhTrangSach === "damaged") {
        const ratio = policy.TiLeBoiThuongHuHong;

        // Tính phần trăm và làm tròn lên một đồng.
        // Chia trước để tránh nhân một số nguyên quá lớn.
        compensation =
            Math.floor(DonGiaTinhBoiThuong / 100) * ratio +
            Math.ceil(((DonGiaTinhBoiThuong % 100) * ratio) / 100);
    } else if (TinhTrangSach === "unusable" || TinhTrangSach === "lost") {
        compensation = DonGiaTinhBoiThuong;
    }

    const total = lateFee + compensation;

    if (!Number.isSafeInteger(total)) {
        throw new ApiError(400, "Tổng tiền xử lý quá lớn");
    }

    return {
        TinhTrangSach,
        TrangThaiXuLy: "resolved",
        NgungChoMuon,
        DonGiaTinhBoiThuong,
        SoNgayQuaHan,
        TienPhatQuaHan: lateFee,
        TienBoiThuong: compensation,
        TongTien: total,
        TrangThaiThanhToan: total === 0 ? "not_required" : "unpaid",
        GhiChuXuLy: GhiChuXuLy.trim(),
        QuyDinhXuLy: { ...policy },
    };
}

module.exports = {
    calculateOverdueFine,
    buildSettlement,
};
