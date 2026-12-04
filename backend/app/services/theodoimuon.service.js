const ApiError = require("../api-error");
const runInventoryTask = require("../utils/inventory-queue");
const calculateOverdueDays = require("../utils/loan-time");

const {
    calculateOverdueFine,
    buildSettlement,
} = require("../utils/loan-settlement");

const {
    finishPendingSettlement,
    recoverPendingSettlements,
} = require("../utils/loan-inventory");

class TheoDoiMuonService {
    constructor(db) {
        this.db = db;
        this.Sach = db.collection("Sach");
        this.TheoDoiMuon = db.collection("TheoDoiMuonSach");
    }

    // Bổ sung thông tin quá hạn.
    addOverdueInfo(documents) {
        const now = new Date();

        return documents.map((document) => {
            const isBorrowing = document.TrangThai === "borrowing";

            const endTime = isBorrowing
                ? now
                : (document.NgayTra ?? document.NgayXuLy ?? null);

            // Đã xử lý: dùng số ngày được chốt khi xử lý.
            const overdueDays =
                document.TrangThaiXuLy === "resolved" &&
                Number.isSafeInteger(document.SoNgayQuaHan)
                    ? document.SoNgayQuaHan
                    : calculateOverdueDays(document.HanTra, endTime);

            const publicDocument = { ...document };
            delete publicDocument.XuLyDangGhi;

            return {
                ...publicDocument,
                DangGhiXuLy: Boolean(document.XuLyDangGhi),
                QuaHan: isBorrowing && overdueDays > 0,
                SoNgayQuaHan: overdueDays,
                DaQuaHan: overdueDays > 0,
                TienPhatQuaHanDuKien: isBorrowing
                    ? calculateOverdueFine(overdueDays)
                    : null,
            };
        });
    }

    // Độc giả xem lịch sử của chính mình.
    async findMine(maDocGia) {
        const documents = await this.TheoDoiMuon.find({
            MaDocGia: maDocGia,
        })
            .sort({ NgayMuon: -1 })
            .toArray();

        return this.addOverdueInfo(documents);
    }

    // Nhân viên xem danh sách lượt mượn.
    async findAllForStaff(trangThai = "") {
        const filter = {};

        if (trangThai) {
            filter.TrangThai = trangThai;
        }

        const documents = await this.TheoDoiMuon.find(filter)
            .sort({ NgayMuon: -1 })
            .toArray();

        return this.addOverdueInfo(documents);
    }

    // Độc giả tự gia hạn một lần, thêm 7 ngày tính từ hạn trả cũ.
    async renewLoan(maTheoDoiMuon, maDocGia) {
        return await runInventoryTask(async () => {
            const loan = await this.TheoDoiMuon.findOne({
                MaTheoDoiMuon: maTheoDoiMuon,
                MaDocGia: maDocGia,
            });

            // Chỉ tìm lượt mượn thuộc độc giả đang đăng nhập.
            if (!loan) {
                throw new ApiError(404, "Không tìm thấy lượt mượn của bạn");
            }

            if (loan.TrangThai !== "borrowing" || loan.NgayTra != null) {
                throw new ApiError(409, "Chỉ có thể gia hạn sách đang mượn");
            }

            if (
                loan.XuLyDangGhi !== undefined ||
                ["pending", "resolved"].includes(loan.TrangThaiXuLy)
            ) {
                throw new ApiError(
                    409,
                    "Lượt mượn đang được xử lý, không thể gia hạn",
                );
            }

            if (
                !(loan.HanTra instanceof Date) ||
                Number.isNaN(loan.HanTra.getTime())
            ) {
                throw new ApiError(
                    409,
                    "Hạn trả không hợp lệ, vui lòng liên hệ nhân viên",
                );
            }

            if (loan.HanTra.getTime() <= Date.now()) {
                throw new ApiError(
                    409,
                    "Sách đã đến hoặc quá hạn trả, không thể gia hạn",
                );
            }

            // Lượt cũ chưa có trường này được xem là chưa gia hạn.
            const renewalCount =
                loan.SoLanGiaHan === undefined ? 0 : loan.SoLanGiaHan;

            if (!Number.isSafeInteger(renewalCount) || renewalCount < 0) {
                throw new ApiError(
                    409,
                    "Số lần gia hạn không hợp lệ, vui lòng liên hệ nhân viên",
                );
            }

            if (renewalCount >= 1) {
                throw new ApiError(
                    409,
                    "Mỗi lượt mượn chỉ được gia hạn một lần",
                );
            }

            // Kiểm tra trạng thái tài khoản hiện tại.
            const reader = await this.db.collection("DocGia").findOne(
                {
                    MaDocGia: maDocGia,
                    TrangThai: "active",
                },
                {
                    projection: { _id: 1 },
                },
            );

            if (!reader) {
                throw new ApiError(
                    403,
                    "Tài khoản độc giả không còn hoạt động",
                );
            }

            // Kiểm tra vụ việc chưa hoàn tất của độc giả.
            const pendingCase = await this.TheoDoiMuon.findOne({
                MaDocGia: maDocGia,
                $or: [
                    { TrangThaiXuLy: "pending" },
                    { XuLyDangGhi: { $exists: true } },
                ],
            });

            if (pendingCase) {
                throw new ApiError(
                    409,
                    "Chưa thể gia hạn vì bạn có vụ việc về sách đang xử lý",
                );
            }

            // Có sách khác quá hạn cũng chưa được gia hạn.
            const overdueLoan = await this.TheoDoiMuon.findOne({
                MaDocGia: maDocGia,
                TrangThai: "borrowing",
                HanTra: { $lte: new Date() },
            });

            if (overdueLoan) {
                throw new ApiError(
                    409,
                    "Chưa thể gia hạn vì bạn đang có sách quá hạn",
                );
            }

            // Kiểm tra khoản phạt/bồi thường chưa thanh toán.
            const unpaidLoan = await this.TheoDoiMuon.findOne({
                MaDocGia: maDocGia,
                TrangThaiThanhToan: "unpaid",
                TongTien: { $gt: 0 },
            });

            if (unpaidLoan) {
                throw new ApiError(
                    409,
                    "Chưa thể gia hạn vì bạn còn khoản phạt hoặc bồi thường chưa thanh toán",
                );
            }

            const now = new Date();

            // Cộng 7 ngày vào hạn cũ, không cộng vào ngày hiện tại.
            const extendedDue = new Date(
                loan.HanTra.getTime() + 7 * 24 * 60 * 60 * 1000,
            );

            if (Number.isNaN(extendedDue.getTime())) {
                throw new ApiError(
                    409,
                    "Không thể tính hạn trả mới từ dữ liệu hiện tại",
                );
            }

            // Cập nhật có điều kiện để tránh gia hạn hai lần.
            const document = await this.TheoDoiMuon.findOneAndUpdate(
                {
                    _id: loan._id,
                    MaDocGia: maDocGia,
                    TrangThai: "borrowing",
                    NgayTra: null,
                    HanTra: loan.HanTra,
                    XuLyDangGhi: { $exists: false },
                    TrangThaiXuLy: {
                        $nin: ["pending", "resolved"],
                    },
                    $or: [
                        { SoLanGiaHan: { $exists: false } },
                        { SoLanGiaHan: 0 },
                    ],

                    // Kiểm tra thời hạn tại thời điểm MongoDB ghi dữ liệu.
                    $expr: {
                        $gt: ["$HanTra", "$$NOW"],
                    },
                },
                {
                    $set: {
                        HanTra: extendedDue,
                        HanTraTruocGiaHan: loan.HanTra,
                        NgayGiaHan: now,
                    },
                    $inc: {
                        SoLanGiaHan: 1,
                    },
                },
                {
                    returnDocument: "after",
                    includeResultMetadata: false,
                },
            );

            if (!document) {
                throw new ApiError(
                    409,
                    "Lượt mượn đã thay đổi hoặc đến hạn trả. Vui lòng tải lại",
                );
            }

            return this.addOverdueInfo([document])[0];
        });
    }

    // Không truyền data: xử lý trả sách bình thường.
    async returnBook(maTheoDoiMuon, msnv, data = {}) {
        const allowedFields = ["TinhTrangSach", "NgungChoMuon", "GhiChuXuLy"];

        if (
            !data ||
            typeof data !== "object" ||
            Array.isArray(data) ||
            Object.keys(data).some((key) => !allowedFields.includes(key))
        ) {
            throw new ApiError(
                400,
                "Chỉ gửi tình trạng sách, lựa chọn sửa và ghi chú",
            );
        }

        return await runInventoryTask(async () => {
            const existingLoan = await this.TheoDoiMuon.findOne({
                MaTheoDoiMuon: maTheoDoiMuon,
            });

            if (!existingLoan) {
                throw new ApiError(404, "Không tìm thấy lượt mượn");
            }

            // Tiếp tục đúng bản xử lý đã ghi nếu lần trước gián đoạn.
            if (existingLoan.XuLyDangGhi) {
                const resumed = await finishPendingSettlement(
                    this.db,
                    existingLoan,
                );

                return this.addOverdueInfo([resumed])[0];
            }

            if (
                existingLoan.TrangThai !== "borrowing" ||
                existingLoan.NgayTra != null
            ) {
                throw new ApiError(
                    409,
                    "Lượt mượn đã được trả hoặc đã xử lý mất sách",
                );
            }

            await recoverPendingSettlements(this.db, existingLoan.MaSach);

            const book = await this.Sach.findOne({
                MaSach: existingLoan.MaSach,
            });

            if (!book) {
                throw new ApiError(
                    409,
                    "Không tìm thấy đầu sách để xử lý lượt mượn",
                );
            }

            if (
                !(existingLoan.HanTra instanceof Date) ||
                Number.isNaN(existingLoan.HanTra.getTime())
            ) {
                throw new ApiError(
                    409,
                    "Hạn trả không hợp lệ. Kiểm tra dữ liệu lượt mượn",
                );
            }

            const now = new Date();

            const condition =
                data.TinhTrangSach === undefined
                    ? "normal"
                    : data.TinhTrangSach;

            // Lượt cũ chưa chụp giá dùng giá sách hiện tại.
            const price = existingLoan.DonGiaKhiMuon ?? book.DonGia;

            const settlement = buildSettlement({
                TinhTrangSach: condition,
                SoNgayQuaHan: calculateOverdueDays(existingLoan.HanTra, now),
                DonGiaTinhBoiThuong: price,
                NgungChoMuon:
                    data.NgungChoMuon === undefined ? false : data.NgungChoMuon,
                GhiChuXuLy:
                    data.GhiChuXuLy === undefined ? "" : data.GhiChuXuLy,
            });

            if (!Number.isSafeInteger(book.SoQuyen) || book.SoQuyen < 1) {
                throw new ApiError(
                    409,
                    "Số quyển của đầu sách không hợp lệ để xử lý",
                );
            }

            const plan = {
                ...settlement,
                TrangThaiXuLy: "resolved",
                TrangThai: condition === "lost" ? "lost" : "returned",
                NgayTra: condition === "lost" ? null : now,
                NgayXuLy: now,
                MSNVXuLy: msnv,
                MSNVNhanTra: condition === "lost" ? null : msnv,
                NguonDonGia:
                    existingLoan.DonGiaKhiMuon != null ? "loan" : "current",
                TrangThaiSuaChua:
                    condition === "damaged" && settlement.NgungChoMuon
                        ? "pending"
                        : "not_required",
                NgayThanhToan: null,
                MSNVThuTien: null,
            };

            // Ghi bản xử lý trước khi cập nhật tồn sách.
            const pending = await this.TheoDoiMuon.findOneAndUpdate(
                {
                    _id: existingLoan._id,
                    TrangThai: "borrowing",
                    NgayTra: null,
                    XuLyDangGhi: { $exists: false },
                },
                {
                    $set: {
                        TrangThaiXuLy: "pending",
                        XuLyDangGhi: plan,
                    },
                },
                {
                    returnDocument: "after",
                    includeResultMetadata: false,
                },
            );

            if (!pending) {
                throw new ApiError(
                    409,
                    "Lượt mượn đã thay đổi. Vui lòng tải lại",
                );
            }

            const document = await finishPendingSettlement(this.db, pending);

            return this.addOverdueInfo([document])[0];
        });
    }

    // Nhân viên xác nhận đã thu đủ khoản tiền được chốt ở 43C.
    async confirmPayment(maTheoDoiMuon, msnv) {
        return await runInventoryTask(async () => {
            const loan = await this.TheoDoiMuon.findOne({
                MaTheoDoiMuon: maTheoDoiMuon,
            });

            if (!loan) {
                throw new ApiError(404, "Không tìm thấy lượt mượn");
            }

            if (
                loan.TrangThaiXuLy !== "resolved" ||
                !["returned", "lost"].includes(loan.TrangThai)
            ) {
                throw new ApiError(
                    409,
                    "Cần hoàn tất xử lý lượt mượn trước khi thu tiền",
                );
            }

            if (
                loan.TrangThaiThanhToan !== "unpaid" ||
                !Number.isSafeInteger(loan.TongTien) ||
                loan.TongTien <= 0
            ) {
                throw new ApiError(
                    409,
                    "Khoản tiền đã được thanh toán hoặc không có khoản phải thu",
                );
            }

            const document = await this.TheoDoiMuon.findOneAndUpdate(
                {
                    _id: loan._id,
                    TrangThaiXuLy: "resolved",
                    TrangThai: {
                        $in: ["returned", "lost"],
                    },
                    TrangThaiThanhToan: "unpaid",
                    TongTien: loan.TongTien,
                    NgayThanhToan: null,
                },
                {
                    $set: {
                        TrangThaiThanhToan: "paid",
                        NgayThanhToan: new Date(),
                        MSNVThuTien: msnv,
                    },
                },
                {
                    returnDocument: "after",
                    includeResultMetadata: false,
                },
            );

            if (!document) {
                throw new ApiError(
                    409,
                    "Thông tin thanh toán đã thay đổi. Vui lòng tải lại",
                );
            }

            return this.addOverdueInfo([document])[0];
        });
    }

    // Nhân viên xác nhận quyển sách đã sửa xong.
    async completeRepair(maTheoDoiMuon, msnv) {
        return await runInventoryTask(async () => {
            const loan = await this.TheoDoiMuon.findOne({
                MaTheoDoiMuon: maTheoDoiMuon,
            });

            if (!loan) {
                throw new ApiError(404, "Không tìm thấy lượt mượn");
            }

            const document = await this.TheoDoiMuon.findOneAndUpdate(
                {
                    _id: loan._id,
                    TrangThai: "returned",
                    TrangThaiXuLy: "resolved",
                    TinhTrangSach: "damaged",
                    TrangThaiSuaChua: "pending",
                },
                {
                    $set: {
                        TrangThaiSuaChua: "completed",
                        NgungChoMuon: false,
                        NgaySuaXong: new Date(),
                        MSNVSuaXong: msnv,
                    },
                },
                {
                    returnDocument: "after",
                    includeResultMetadata: false,
                },
            );

            if (!document) {
                throw new ApiError(
                    409,
                    "Chỉ xác nhận sửa xong cho sách hỏng đang chờ sửa",
                );
            }

            return this.addOverdueInfo([document])[0];
        });
    }
}

module.exports = TheoDoiMuonService;
