const NhaXuatBanService = require("../services/nhaxuatban.service");
const MongoDB = require("../utils/mongodb.util");

// next là hàm dùng để chuyển quyền xử lý cho middleware tiếp theo.
// Trong đoạn code này, nó được dùng để chuyển lỗi đến middleware xử lý lỗi.
exports.findAll = async (req, res, next) => {
    try {
        const nhaXuatBanService = new NhaXuatBanService(MongoDB.db);

        const documents = await nhaXuatBanService.findAll();

        return res.json(documents);
    } catch (error) {
        return next(error);
    }
};

exports.create = async (req, res, next) => {
    const { MaNXB, TenNXB, DiaChi } = req.body || {};
    //  req.body || {}; Nếu req.body không có giá trị hợp lệ (ví dụ undefined hoặc null) thì sử dụng một đối tượng rỗng {} thay thế.
    // Kiểm tra kiểu dữ liệu và nội dung bắt buộc.
    if (
        typeof MaNXB !== "string" ||
        typeof TenNXB !== "string" ||
        typeof DiaChi !== "string" ||
        // trim() là phương thức loại bỏ khoảng trắng ở đầu và cuối chuỗi.
        // chuỗi rỗng "" được xem là false khi chuyển sang kiểu Boolean.
        !MaNXB.trim() ||
        !TenNXB.trim() ||
        !DiaChi.trim()
    ) {
        return res.status(400).json({
            message: "Vui lòng nhập đầy đủ mã, tên và địa chỉ nhà xuất bản",
        });
    }

    // Mã chỉ gồm chữ, số, dấu gạch ngang hoặc gạch dưới.
    if (!/^[A-Za-z0-9_-]{1,30}$/.test(MaNXB.trim())) {
        return res.status(400).json({
            message: "Mã nhà xuất bản không hợp lệ",
        });
    }

    if (TenNXB.trim().length > 200 || DiaChi.trim().length > 500) {
        return res.status(400).json({
            message: "Tên hoặc địa chỉ nhà xuất bản quá dài",
        });
    }

    // Controller bắt đầu giao nhiệm vụ thêm dữ liệu cho Service.
    try {
        const nhaXuatBanService = new NhaXuatBanService(MongoDB.db);

        const document = await nhaXuatBanService.create(
            {
                MaNXB: MaNXB.trim().toUpperCase(),
                TenNXB: TenNXB.trim(),
                DiaChi: DiaChi.trim(),
            },
            req.nhanVien,
        );

        // .json(document): Gửi thông tin nhà xuất bản vừa được thêm dưới dạng JSON.
        return res.status(201).json(document);
    } catch (error) {
        // 11000 là mã lỗi MongoDB thường dùng khi vi phạm ràng buộc duy nhất
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Mã nhà xuất bản đã tồn tại",
            });
        }

        return next(error);
    }
};
exports.update = async (req, res, next) => {
    // params dùng để lấy các giá trị được truyền trực tiếp trên URL
    const maNXB = req.params.maNXB.trim().toUpperCase();
    const { TenNXB, DiaChi } = req.body || {};

    if (
        typeof TenNXB !== "string" ||
        typeof DiaChi !== "string" ||
        !TenNXB.trim() ||
        !DiaChi.trim()
    ) {
        return res.status(400).json({
            message: "Vui lòng nhập tên và địa chỉ nhà xuất bản",
        });
    }

    if (TenNXB.trim().length > 200 || DiaChi.trim().length > 500) {
        return res.status(400).json({
            message: "Tên hoặc địa chỉ nhà xuất bản quá dài",
        });
    }

    try {
        const nhaXuatBanService = new NhaXuatBanService(MongoDB.db);
        const document = await nhaXuatBanService.update(
            maNXB,
            {
                TenNXB: TenNXB.trim(),
                DiaChi: DiaChi.trim(),
            },
            req.nhanVien,
        );
        if (!document) {
            return res.status(404).json({
                message: "Không tìm thấy nhà xuất bản",
            });
        }

        return res.json(document);
    } catch (error) {
        return next(error);
    }
};

exports.delete = async (req, res, next) => {
    const maNXB = req.params.maNXB.trim().toUpperCase();

    try {
        const nhaXuatBanService = new NhaXuatBanService(MongoDB.db);

        const isUsed = await nhaXuatBanService.isUsed(maNXB);

        if (isUsed) {
            return res.status(409).json({
                message: "Nhà xuất bản đang có sách, không thể xóa",
            });
        }

        const deletedCount = await nhaXuatBanService.delete(
            maNXB,
            req.nhanVien,
        );

        if (deletedCount === 0) {
            return res.status(404).json({
                message: "Không tìm thấy nhà xuất bản",
            });
        }

        return res.json({
            message: "Đã xóa nhà xuất bản",
        });
    } catch (error) {
        return next(error);
    }
};
