const YeuCauMuonService = require("../services/yeucaumuon.service");
const MongoDB = require("../utils/mongodb.util");
const ApiError = require("../api-error");
const {
    recoverPendingSettlements,
    countRepairing,
} = require("../utils/loan-inventory");

// Độc giả gửi yêu cầu mượn sách.
exports.create = async (req, res, next) => {
    const { MaSach } = req.body || {};

    // Kiểm tra mã sách gửi lên.
    if (
        typeof MaSach !== "string" ||
        !/^[A-Za-z0-9_-]{1,30}$/.test(MaSach.trim())
    ) {
        return res.status(400).json({
            message: "Mã sách không hợp lệ",
        });
    }

    try {
        const yeuCauMuonService = new YeuCauMuonService(MongoDB.db);

        // Lấy mã độc giả từ middleware đã xác thực.
        // Người dùng không được chọn mã độc giả khác trong Body.
        const maDocGia = req.docGia.MaDocGia;

        const document = await yeuCauMuonService.create(
            maDocGia,
            MaSach.trim().toUpperCase(),
        );

        return res.status(201).json({
            message: "Đã gửi yêu cầu mượn sách. Vui lòng chờ duyệt",
            yeucau: document,
        });
    } catch (error) {
        // Xử lý trường hợp hai yêu cầu trùng được gửi gần nhau.
        if (error.code === 11000) {
            return next(
                new ApiError(
                    409,
                    "Yêu cầu bị trùng. Vui lòng kiểm tra lại danh sách yêu cầu",
                ),
            );
        }

        return next(error);
    }
};

// Độc giả xem danh sách yêu cầu của mình.
exports.findMine = async (req, res, next) => {
    try {
        const yeuCauMuonService = new YeuCauMuonService(MongoDB.db);

        // Lấy người đang đăng nhập từ middleware.
        const maDocGia = req.docGia.MaDocGia;

        const documents = await yeuCauMuonService.findMine(maDocGia);

        return res.json(documents);
    } catch (error) {
        return next(error);
    }
};

// Độc giả hủy yêu cầu đang chờ duyệt.
exports.cancel = async (req, res, next) => {
    // Giữ nguyên chữ hoa/thường của mã yêu cầu.
    const maYeuCau = req.params.maYeuCau.trim();

    if (!/^[A-Za-z0-9_-]{1,80}$/.test(maYeuCau)) {
        return res.status(400).json({
            message: "Mã yêu cầu không hợp lệ",
        });
    }

    try {
        const yeuCauMuonService = new YeuCauMuonService(MongoDB.db);

        // Không nhận mã độc giả từ Body.
        const maDocGia = req.docGia.MaDocGia;

        const document = await yeuCauMuonService.cancel(maYeuCau, maDocGia);

        return res.json({
            message: "Đã hủy yêu cầu mượn sách",
            yeucau: document,
        });
    } catch (error) {
        return next(error);
    }
};

// Nhân viên xem danh sách yêu cầu mượn.
exports.findAllForStaff = async (req, res, next) => {
    // Ví dụ: /quanly?trangthai=pending.
    // req.query: Lấy các tham số truy vấn (query parameters) từ URL.
    // ?? "": Nếu req.query.trangthai là null hoặc undefined thì gán chuỗi rỗng "".
    const trangThai = req.query.trangthai ?? "";

    // một mảng chứa các trạng thái hợp lệ của yêu cầu mượn sách.
    const allowedStatuses = [
        "pending",
        "approved",
        "rejected",
        "cancelled",
        // Đã hết hạn
        "expired",
        // Đã nhận sách
        "collected",
    ];

    // Chỉ cho lọc bằng những trạng thái đã quy định.
    if (
        typeof trangThai !== "string" ||
        (trangThai !== "" && !allowedStatuses.includes(trangThai))
    ) {
        return res.status(400).json({
            message: "Trạng thái lọc không hợp lệ",
        });
    }

    try {
        const yeuCauMuonService = new YeuCauMuonService(MongoDB.db);

        const documents = await yeuCauMuonService.findAllForStaff(trangThai);

        return res.json(documents);
    } catch (error) {
        return next(error);
    }
};

// Nhân viên duyệt hoặc từ chối yêu cầu mượn.
exports.decide = async (req, res, next) => {
    const maYeuCau = req.params.maYeuCau.trim();
    const { DongY, LyDo = "" } = req.body || {};

    if (!/^[A-Za-z0-9_-]{1,80}$/.test(maYeuCau)) {
        return res.status(400).json({
            message: "Mã yêu cầu không hợp lệ",
        });
    }

    // DongY phải là true hoặc false, không phải chuỗi.
    if (typeof DongY !== "boolean") {
        return res.status(400).json({
            message: "Quyết định xử lý phải là true hoặc false",
        });
    }

    if (typeof LyDo !== "string" || LyDo.length > 500) {
        return res.status(400).json({
            message: "Lý do phải là chuỗi, tối đa 500 ký tự",
        });
    }

    if (!DongY && !LyDo.trim()) {
        return res.status(400).json({
            message: "Vui lòng nhập lý do từ chối",
        });
    }

    try {
        const service = new YeuCauMuonService(MongoDB.db);

        // Lấy người xử lý từ tài khoản nhân viên đã xác thực.
        const document = await service.decide(
            maYeuCau,
            req.nhanVien.MSNV,
            DongY,
            LyDo.trim(),
        );

        return res.json({
            message: DongY
                ? "Đã duyệt yêu cầu. Độc giả cần nhận sách trong 2 ngày"
                : "Đã từ chối yêu cầu mượn",
            yeucau: document,
        });
    } catch (error) {
        return next(error);
    }
};

// Nhân viên xác nhận giao sách thực tế.
exports.handover = async (req, res, next) => {
    const maYeuCau = req.params.maYeuCau.trim();

    if (!/^[A-Za-z0-9_-]{1,80}$/.test(maYeuCau)) {
        return res.status(400).json({
            message: "Mã yêu cầu không hợp lệ",
        });
    }

    try {
        const yeuCauMuonService = new YeuCauMuonService(MongoDB.db);

        // Mã nhân viên lấy từ middleware đã xác thực.
        const msnv = req.nhanVien.MSNV;

        const document = await yeuCauMuonService.handover(maYeuCau, msnv);

        return res.json({
            message: "Đã xác nhận giao sách cho độc giả",
            luotmuon: document,
        });
    } catch (error) {
        if (error.code === 11000) {
            return next(
                new ApiError(409, "Lượt mượn bị trùng. Vui lòng kiểm tra lại"),
            );
        }

        return next(error);
    }
};
