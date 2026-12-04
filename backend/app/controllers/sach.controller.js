const SachService = require("../services/sach.service");
const MongoDB = require("../utils/mongodb.util");

// Ảnh và mô tả không bắt buộc, sách cũ có thể chưa có.
function validateBookContent(anhBia, moTa) {
    if (
        anhBia !== undefined &&
        (typeof anhBia !== "string" || anhBia.trim().length > 500)
    ) {
        return "Đường dẫn ảnh bìa phải là chuỗi, tối đa 500 ký tự";
    }

    if (
        moTa !== undefined &&
        (typeof moTa !== "string" || moTa.trim().length > 5000)
    ) {
        return "Mô tả phải là chuỗi, tối đa 5000 ký tự";
    }

    return "";
}

// Xem danh sách hoặc tìm kiếm sách.
exports.findAll = async (req, res, next) => {
    // req.query chứa các tham số truy vấn nằm sau dấu ? trong URL.
    // ??Nếu req.query.keyword khác null và undefined thì lấy giá trị đó.Nếu giá trị là null hoặc undefined thì lấy chuỗi rỗng "".
    const keyword = req.query.keyword ?? "";

    if (typeof keyword !== "string" || keyword.length > 100) {
        return res.status(400).json({
            message: "Từ khóa phải là chuỗi, tối đa 100 ký tự",
        });
    }

    try {
        const sachService = new SachService(MongoDB.db);

        const documents = await sachService.findAll(keyword.trim());

        return res.json(documents);
    } catch (error) {
        return next(error);
    }
};

// Thêm sách.
exports.create = async (req, res, next) => {
    const {
        MaSach,
        TenSach,
        DonGia,
        SoQuyen,
        NamXuatBan,
        MaNXB,
        AnhBia,
        MoTa,
    } = req.body || {};

    // ?.ây là toán tử optional chaining (truy cập thuộc tính an toàn).
    // Nếu req.body không tồn tại thì biểu thức trả về undefined, thay vì gây lỗi khi truy cập thuộc tính.
    const tacGia = req.body?.TacGia;
    const contentError = validateBookContent(AnhBia, MoTa);

    if (contentError) {
        return res.status(400).json({
            message: contentError,
        });
    }

    // Kiểm tra các trường văn bản bắt buộc.
    const requiredTexts = [MaSach, TenSach, MaNXB, tacGia];

    // some() là phương thức của mảng, dùng để kiểm tra xem có ít nhất một phần tử thỏa mãn điều kiện hay không.
    // Với mỗi phần tử value, kiểm tra xem nó có phải chuỗi không và có bị rỗng không.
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

    // Phương thức test() kiểm tra một chuỗi có khớp với Regex hay không.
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

        const document = await sachService.create(
            {
                MaSach: MaSach.trim().toUpperCase(),
                TenSach: TenSach.trim(),
                DonGia,
                SoQuyen,
                NamXuatBan,
                MaNXB: MaNXB.trim().toUpperCase(),
                TacGia: tacGia.trim(),
                AnhBia: AnhBia?.trim(),
                MoTa: MoTa?.trim(),
            },
            req.nhanVien,
        );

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

// Cập nhật thông tin sách.
exports.update = async (req, res, next) => {
    const maSach = req.params.maSach.trim().toUpperCase();

    const { TenSach, DonGia, SoQuyen, NamXuatBan, MaNXB, AnhBia, MoTa } =
        req.body || {};
    const tacGia = req.body?.TacGia;
    const contentError = validateBookContent(AnhBia, MoTa);

    if (contentError) {
        return res.status(400).json({
            message: contentError,
        });
    }

    // Kiểm tra văn bản bắt buộc.
    const requiredTexts = [TenSach, MaNXB, tacGia];

    const hasInvalidText = requiredTexts.some(
        (value) => typeof value !== "string" || !value.trim(),
    );

    if (hasInvalidText) {
        return res.status(400).json({
            message:
                "Vui lòng nhập đầy đủ tên sách, mã nhà xuất bản và nguồn gốc/tác giả",
        });
    }

    const codePattern = /^[A-Za-z0-9_-]{1,30}$/;

    if (!codePattern.test(maSach) || !codePattern.test(MaNXB.trim())) {
        return res.status(400).json({
            message: "Mã sách hoặc mã nhà xuất bản không hợp lệ",
        });
    }

    if (TenSach.trim().length > 300 || tacGia.trim().length > 500) {
        return res.status(400).json({
            message: "Tên sách hoặc thông tin tác giả quá dài",
        });
    }

    if (!Number.isSafeInteger(DonGia) || DonGia < 0) {
        return res.status(400).json({
            message: "Đơn giá phải là số nguyên không âm",
        });
    }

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
                message: "Nhà xuất bản chưa tồn tại",
            });
        }

        const document = await sachService.update(
            maSach,
            {
                TenSach: TenSach.trim(),
                DonGia,
                SoQuyen,
                NamXuatBan,
                MaNXB: MaNXB.trim().toUpperCase(),
                TacGia: tacGia.trim(),
                AnhBia: AnhBia?.trim(),
                MoTa: MoTa?.trim(),
            },
            req.nhanVien,
        );

        if (!document) {
            return res.status(404).json({
                message: "Không tìm thấy sách",
            });
        }

        return res.json(document);
    } catch (error) {
        return next(error);
    }
};

// Xem chi tiết sách.
exports.findOne = async (req, res, next) => {
    const maSach = req.params.maSach.trim().toUpperCase();

    if (!/^[A-Za-z0-9_-]{1,30}$/.test(maSach)) {
        return res.status(400).json({
            message: "Mã sách không hợp lệ",
        });
    }

    try {
        const sachService = new SachService(MongoDB.db);

        const document = await sachService.findByCode(maSach);

        if (!document) {
            return res.status(404).json({
                message: "Không tìm thấy sách",
            });
        }

        return res.json(document);
    } catch (error) {
        return next(error);
    }
};

exports.delete = async (req, res, next) => {
    const maSach = req.params.maSach.trim().toUpperCase();

    if (!/^[A-Za-z0-9_-]{1,30}$/.test(maSach)) {
        return res.status(400).json({
            message: "Mã sách không hợp lệ",
        });
    }

    try {
        const sachService = new SachService(MongoDB.db);
        const deletedCount = await sachService.delete(maSach, req.nhanVien);

        if (!deletedCount) {
            return res.status(404).json({
                message: "Không tìm thấy sách",
            });
        }

        return res.json({
            message: "Đã xóa sách thành công.",
        });
    } catch (error) {
        return next(error);
    }
};
