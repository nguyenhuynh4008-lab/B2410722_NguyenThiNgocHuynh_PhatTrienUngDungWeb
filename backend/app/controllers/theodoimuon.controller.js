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

    // Hiện tại phần cơ bản có hai trạng thái lượt mượn.
    const allowedStatuses = ["borrowing", "returned"];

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
