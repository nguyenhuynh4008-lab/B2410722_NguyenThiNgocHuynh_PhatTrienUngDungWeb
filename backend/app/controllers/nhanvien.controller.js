const NhanVienService = require("../services/nhanvien.service");
const MongoDB = require("../utils/mongodb.util");

// Kiểm tra và chuẩn hóa mã nhân viên.
function normalizeMSNV(value) {
    if (typeof value !== "string") {
        return null;
    }

    const msnv = value.trim().toUpperCase();

    return /^[A-Z0-9_-]{1,30}$/.test(msnv) ? msnv : null;
}

// Kiểm tra thông tin hồ sơ.
function validateProfile(data) {
    const values = [data.HoTenNV, data.ChucVu, data.DiaChi, data.SoDienThoai];

    if (values.some((value) => typeof value !== "string" || !value.trim())) {
        return "Vui lòng nhập đầy đủ họ tên, chức vụ, địa chỉ và điện thoại";
    }

    if (data.HoTenNV.trim().length > 150 || data.DiaChi.trim().length > 500) {
        return "Họ tên hoặc địa chỉ quá dài";
    }

    if (!["Quản lý", "Nhân viên"].includes(data.ChucVu.trim())) {
        return "Chức vụ chỉ được là Quản lý hoặc Nhân viên";
    }

    if (!/^0[0-9]{9}$/.test(data.SoDienThoai.trim())) {
        return "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0";
    }

    return "";
}

// Chọn các trường hồ sơ được phép cập nhật.
function getProfile(data) {
    const profile = {
        HoTenNV: data.HoTenNV.trim(),
        ChucVu: data.ChucVu.trim(),
        DiaChi: data.DiaChi.trim(),
        SoDienThoai: data.SoDienThoai.trim(),
    };

    for (const field of ["NgaySinh", "Phai", "NgayVaoLam"]) {
        if (Object.hasOwn(data, field)) {
            profile[field] = data[field];
        }
    }

    return profile;
}

// Xem danh sách.
exports.findAll = async (req, res, next) => {
    const keyword = req.query.keyword ?? "";

    if (typeof keyword !== "string" || keyword.length > 100) {
        return res.status(400).json({
            message: "Từ khóa phải là chuỗi, tối đa 100 ký tự",
        });
    }

    try {
        const service = new NhanVienService(MongoDB.db);
        const documents = await service.findAll(keyword.trim());

        return res.json(documents);
    } catch (error) {
        return next(error);
    }
};

// Xem một nhân viên.
exports.findOne = async (req, res, next) => {
    const msnv = normalizeMSNV(req.params.msnv);

    if (!msnv) {
        return res.status(400).json({
            message: "Mã nhân viên không hợp lệ",
        });
    }

    try {
        const service = new NhanVienService(MongoDB.db);
        const document = await service.findPublicByMSNV(msnv);

        if (!document) {
            return res.status(404).json({
                message: "Không tìm thấy nhân viên",
            });
        }

        return res.json(document);
    } catch (error) {
        return next(error);
    }
};

// Tạo tài khoản nhân viên.
exports.create = async (req, res, next) => {
    const data = req.body || {};
    const msnv = normalizeMSNV(data.MSNV);
    const profileError = validateProfile(data);

    if (!msnv) {
        return res.status(400).json({
            message:
                "Mã nhân viên chỉ gồm chữ, số, gạch ngang hoặc gạch dưới, tối đa 30 ký tự",
        });
    }

    if (profileError) {
        return res.status(400).json({
            message: profileError,
        });
    }

    if (
        typeof data.Password !== "string" ||
        !data.Password.trim() ||
        data.Password.length < 8 ||
        Buffer.byteLength(data.Password, "utf8") > 72
    ) {
        return res.status(400).json({
            message:
                "Mật khẩu phải có ít nhất 8 ký tự và không quá 72 byte UTF-8",
        });
    }

    try {
        const service = new NhanVienService(MongoDB.db);

        const document = await service.create(req.nhanVien.MSNV, {
            MSNV: msnv,
            ...getProfile(data),
            Password: data.Password,
        });

        return res.status(201).json({
            message: "Đã tạo tài khoản nhân viên",
            nhanvien: document,
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Mã nhân viên đã tồn tại",
            });
        }

        return next(error);
    }
};

// Sửa thông tin nhân viên.
exports.update = async (req, res, next) => {
    const msnv = normalizeMSNV(req.params.msnv);
    const data = req.body || {};
    const profileError = validateProfile(data);

    if (!msnv) {
        return res.status(400).json({
            message: "Mã nhân viên không hợp lệ",
        });
    }

    if (profileError) {
        return res.status(400).json({
            message: profileError,
        });
    }

    try {
        const service = new NhanVienService(MongoDB.db);

        const document = await service.update(
            req.nhanVien.MSNV,
            msnv,
            getProfile(data),
        );

        return res.json({
            message: "Đã cập nhật thông tin nhân viên",
            nhanvien: document,
        });
    } catch (error) {
        return next(error);
    }
};

// Khóa hoặc mở khóa tài khoản.
exports.updateStatus = async (req, res, next) => {
    const msnv = normalizeMSNV(req.params.msnv);
    const status = req.body?.TrangThai;

    if (!msnv) {
        return res.status(400).json({
            message: "Mã nhân viên không hợp lệ",
        });
    }

    if (!["active", "blocked"].includes(status)) {
        return res.status(400).json({
            message: "Trạng thái không hợp lệ",
        });
    }

    try {
        const service = new NhanVienService(MongoDB.db);

        const document = await service.updateStatus(
            req.nhanVien.MSNV,
            msnv,
            status,
        );

        return res.json({
            message:
                status === "blocked"
                    ? "Đã khóa tài khoản nhân viên"
                    : "Đã mở khóa tài khoản nhân viên",
            nhanvien: document,
        });
    } catch (error) {
        return next(error);
    }
};
