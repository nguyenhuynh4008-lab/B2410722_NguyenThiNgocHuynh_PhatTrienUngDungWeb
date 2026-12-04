const DocGiaService = require("../services/docgia.service");
const MongoDB = require("../utils/mongodb.util");

// Nhân viên xem danh sách hoặc tìm kiếm độc giả.
exports.findAll = async (req, res, next) => {
    const keyword = req.query.keyword ?? "";

    if (typeof keyword !== "string" || keyword.length > 100) {
        return res.status(400).json({
            message: "Từ khóa phải là chuỗi, tối đa 100 ký tự",
        });
    }

    try {
        const docGiaService = new DocGiaService(MongoDB.db);

        const documents = await docGiaService.findAll(keyword.trim());

        return res.json(documents);
    } catch (error) {
        return next(error);
    }
};

// Nhân viên xem chi tiết một độc giả.
exports.findOne = async (req, res, next) => {
    // Giữ nguyên chữ hoa/thường của mã đã tạo.
    const maDocGia = req.params.maDocGia.trim();

    try {
        const docGiaService = new DocGiaService(MongoDB.db);

        // Phương thức này đã loại Password khỏi kết quả.
        const document = await docGiaService.findByCode(maDocGia);

        if (!document) {
            return res.status(404).json({
                message: "Không tìm thấy độc giả",
            });
        }

        return res.json(document);
    } catch (error) {
        return next(error);
    }
};

// Nhân viên khóa hoặc mở khóa tài khoản.
exports.updateStatus = async (req, res, next) => {
    const maDocGia = req.params.maDocGia.trim();
    const { TrangThai } = req.body || {};

    // Chỉ nhận hai trạng thái đã quy định.
    if (!["active", "blocked"].includes(TrangThai)) {
        return res.status(400).json({
            message: "Trạng thái phải là active hoặc blocked",
        });
    }

    try {
        const docGiaService = new DocGiaService(MongoDB.db);

        const document = await docGiaService.updateStatus(
            maDocGia,
            TrangThai,
            req.nhanVien,
        );
        if (!document) {
            return res.status(404).json({
                message: "Không tìm thấy độc giả",
            });
        }

        return res.json({
            message:
                TrangThai === "blocked"
                    ? "Đã khóa tài khoản độc giả"
                    : "Đã mở khóa tài khoản độc giả",
            docgia: document,
        });
    } catch (error) {
        return next(error);
    }
};
