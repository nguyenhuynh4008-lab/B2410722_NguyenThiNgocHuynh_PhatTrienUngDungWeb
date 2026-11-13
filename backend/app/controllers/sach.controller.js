const SachService = require("../services/sach.service");
const MongoDB = require("../utils/mongodb.util");

// Xem danh sách sách.
exports.findAll = async (req, res, next) => {
    try {
        const sachService = new SachService(MongoDB.db);

        const documents = await sachService.findAll();

        return res.json(documents);
    } catch (error) {
        return next(error);
    }
};

// Thêm sách.
exports.create = async (req, res, next) => {
    const { MaSach, TenSach, DonGia, SoQuyen, NamXuatBan, MaNXB } =
        req.body || {};

    const tacGia = req.body?.["NguonGoc/TacGia"];

    // Kiểm tra các trường văn bản bắt buộc.
    const requiredTexts = [MaSach, TenSach, MaNXB, tacGia];

    const hasInvalidText = requiredTexts.some(
        (value) => typeof value !== "string" || !value.trim(),
    );

    if (hasInvalidText) {
        return res.status(400).json({
            message:
                "Vui lòng nhập đầy đủ mã sách, tên sách, mã nhà xuất bản và nguồn gốc/tác giả",
        });
    }

    // Kiểm tra định dạng mã.
    const codePattern = /^[A-Za-z0-9_-]{1,30}$/;

    if (!codePattern.test(MaSach.trim()) || !codePattern.test(MaNXB.trim())) {
        return res.status(400).json({
            message:
                "Mã chỉ gồm chữ, số, dấu gạch ngang hoặc gạch dưới, tối đa 30 ký tự",
        });
    }

    if (TenSach.trim().length > 300 || tacGia.trim().length > 500) {
        return res.status(400).json({
            message: "Tên sách hoặc thông tin tác giả quá dài",
        });
    }

    // Đơn giá tính bằng đồng, là số nguyên không âm.
    if (!Number.isSafeInteger(DonGia) || DonGia < 0) {
        return res.status(400).json({
            message: "Đơn giá phải là số nguyên không âm",
        });
    }

    // Số quyển phải là số nguyên không âm.
    if (!Number.isSafeInteger(SoQuyen) || SoQuyen < 0) {
        return res.status(400).json({
            message: "Số quyển phải là số nguyên không âm",
        });
    }

    const currentYear = new Date().getFullYear();

    if (
        !Number.isInteger(NamXuatBan) ||
        NamXuatBan < 1000 ||
        NamXuatBan > currentYear
    ) {
        return res.status(400).json({
            message: `Năm xuất bản phải từ 1000 đến ${currentYear}`,
        });
    }

    try {
        const sachService = new SachService(MongoDB.db);

        const publisher = await sachService.findPublisher(
            MaNXB.trim().toUpperCase(),
        );

        if (!publisher) {
            return res.status(400).json({
                message:
                    "Nhà xuất bản chưa tồn tại. Vui lòng thêm nhà xuất bản trước",
            });
        }

        const document = await sachService.create({
            MaSach: MaSach.trim().toUpperCase(),
            TenSach: TenSach.trim(),
            DonGia,
            SoQuyen,
            NamXuatBan,
            MaNXB: MaNXB.trim().toUpperCase(),
            "NguonGoc/TacGia": tacGia.trim(),
        });

        return res.status(201).json(document);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Mã sách đã tồn tại",
            });
        }

        return next(error);
    }
};
