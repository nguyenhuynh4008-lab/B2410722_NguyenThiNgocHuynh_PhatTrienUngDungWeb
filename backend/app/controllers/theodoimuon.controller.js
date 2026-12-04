const TheoDoiMuonService = require("../services/theodoimuon.service");
const MongoDB = require("../utils/mongodb.util");

// Độc giả xem các lượt mượn của mình.
exports.findMine = async (req, res, next) => {
    try {
        const theoDoiMuonService = new TheoDoiMuonService(MongoDB.db);

        // Lấy mã từ tài khoản đã xác thực.
        const maDocGia = req.docGia.MaDocGia;

        const documents = await theoDoiMuonService.findMine(maDocGia);

        return res.json(documents);
    } catch (error) {
        return next(error);
    }
};

// Nhân viên xem các lượt mượn.
exports.findAllForStaff = async (req, res, next) => {
    const trangThai = req.query.trangthai ?? "";

    const allowedStatuses = ["borrowing", "returned", "lost"];

    if (
        typeof trangThai !== "string" ||
        (trangThai !== "" && !allowedStatuses.includes(trangThai))
    ) {
        return res.status(400).json({
            message: "Trạng thái lọc không hợp lệ",
        });
    }

    try {
        const theoDoiMuonService = new TheoDoiMuonService(MongoDB.db);

        const documents = await theoDoiMuonService.findAllForStaff(trangThai);

        return res.json(documents);
    } catch (error) {
        return next(error);
    }
};

// Nhân viên xác nhận trả sách.
exports.returnBook = async (req, res, next) => {
    const maTheoDoiMuon = req.params.maTheoDoiMuon.trim();

    // Kiểm tra định dạng mã lượt mượn.
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(maTheoDoiMuon)) {
        return res.status(400).json({
            message: "Mã lượt mượn không hợp lệ",
        });
    }

    try {
        const theoDoiMuonService = new TheoDoiMuonService(MongoDB.db);

        // Lấy nhân viên đã được middleware xác thực.
        const msnv = req.nhanVien.MSNV;

        const document = await theoDoiMuonService.returnBook(
            maTheoDoiMuon,
            msnv,
        );

        return res.json({
            message: "Đã xác nhận trả sách",
            luotmuon: document,
        });
    } catch (error) {
        return next(error);
    }
};

// Nhân viên xử lý trả bình thường, hỏng hoặc mất sách.
exports.processLoan = async (req, res, next) => {
    const code = req.params.maTheoDoiMuon?.trim() ?? "";

    if (!/^[A-Za-z0-9_-]{1,80}$/.test(code)) {
        return res.status(400).json({
            message: "Mã lượt mượn không hợp lệ",
        });
    }

    if (
        !req.body ||
        typeof req.body !== "object" ||
        Array.isArray(req.body) ||
        typeof req.body.TinhTrangSach !== "string"
    ) {
        return res.status(400).json({
            message: "Vui lòng gửi tình trạng sách cần xử lý",
        });
    }

    try {
        const service = new TheoDoiMuonService(MongoDB.db);

        const document = await service.returnBook(
            code,
            req.nhanVien.MSNV,
            req.body,
        );

        return res.json({
            message:
                document.TrangThai === "lost"
                    ? "Đã ghi nhận mất sách và khoản phải thanh toán"
                    : "Đã ghi nhận trả sách và kết quả xử lý",
            luotmuon: document,
        });
    } catch (error) {
        return next(error);
    }
};

// Nhân viên xác nhận đã thu đủ tiền.
exports.confirmPayment = async (req, res, next) => {
    const code = req.params.maTheoDoiMuon?.trim() ?? "";

    if (!/^[A-Za-z0-9_-]{1,80}$/.test(code)) {
        return res.status(400).json({
            message: "Mã lượt mượn không hợp lệ",
        });
    }

    if (
        req.body != null &&
        (typeof req.body !== "object" ||
            Array.isArray(req.body) ||
            Object.keys(req.body).length > 0)
    ) {
        return res.status(400).json({
            message: "Chọn Body → none. Số tiền lấy từ kết quả xử lý đã lưu",
        });
    }

    try {
        const service = new TheoDoiMuonService(MongoDB.db);

        const document = await service.confirmPayment(code, req.nhanVien.MSNV);

        return res.json({
            message: "Đã ghi nhận thanh toán đầy đủ",
            luotmuon: document,
        });
    } catch (error) {
        return next(error);
    }
};

// Nhân viên xác nhận sách đã sửa xong.
exports.completeRepair = async (req, res, next) => {
    const code = req.params.maTheoDoiMuon?.trim() ?? "";

    if (!/^[A-Za-z0-9_-]{1,80}$/.test(code)) {
        return res.status(400).json({
            message: "Mã lượt mượn không hợp lệ",
        });
    }

    if (
        req.body != null &&
        (typeof req.body !== "object" ||
            Array.isArray(req.body) ||
            Object.keys(req.body).length > 0)
    ) {
        return res.status(400).json({
            message: "Chọn Body → none để xác nhận sửa xong",
        });
    }

    try {
        const service = new TheoDoiMuonService(MongoDB.db);

        const document = await service.completeRepair(code, req.nhanVien.MSNV);

        return res.json({
            message: "Đã xác nhận sách sửa xong và có thể cho mượn lại",
            luotmuon: document,
        });
    } catch (error) {
        return next(error);
    }
};

// Độc giả gia hạn lượt mượn của chính mình.
exports.renewLoan = async (req, res, next) => {
    const code = req.params.maTheoDoiMuon?.trim() ?? "";

    if (!/^[A-Za-z0-9_-]{1,80}$/.test(code)) {
        return res.status(400).json({
            message: "Mã lượt mượn không hợp lệ",
        });
    }

    // Không nhận hạn trả, số ngày hoặc mã độc giả từ client.
    if (
        req.body != null &&
        (typeof req.body !== "object" ||
            Array.isArray(req.body) ||
            Object.keys(req.body).length > 0)
    ) {
        return res.status(400).json({
            message: "Chọn Body → none. Hệ thống tự gia hạn thêm 7 ngày",
        });
    }

    try {
        const service = new TheoDoiMuonService(MongoDB.db);

        const document = await service.renewLoan(code, req.docGia.MaDocGia);

        return res.json({
            message: "Đã gia hạn thêm 7 ngày tính từ hạn trả cũ",
            luotmuon: document,
        });
    } catch (error) {
        return next(error);
    }
};
