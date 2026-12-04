const ApiError = require("../api-error");

const modules = ["sach", "nhaxuatban", "docgia", "nhanvien"];
const actions = ["create", "update", "delete", "block", "unblock"];
const statuses = ["pending", "success", "failed", "unconfirmed"];

const indexTasks = new WeakMap();

const safeFields = {
    sach: [
        "MaSach",
        "TenSach",
        "DonGia",
        "SoQuyen",
        "NamXuatBan",
        "MaNXB",
        "NguonGoc/TacGia",
        "TacGia",
        "AnhBia",
        "MoTa",
    ],
    nhaxuatban: ["MaNXB", "TenNXB", "DiaChi"],
    docgia: ["TrangThai"],
    nhanvien: [
        "MSNV",
        "HoTenNV",
        "NgaySinh",
        "Phai",
        "NgayVaoLam",
        "ChucVu",
        "DiaChi",
        "SoDienThoai",
        "TrangThai",
    ],
};

function positiveInteger(value, fallback, max) {
    if (value === undefined) return fallback;

    if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value)) {
        throw new ApiError(400, "Trang và số dòng phải là số nguyên dương");
    }

    const number = Number(value);

    if (!Number.isSafeInteger(number) || number > max) {
        throw new ApiError(400, "Trang hoặc số dòng vượt giới hạn cho phép");
    }

    return number;
}

// Ngày lọc được hiểu theo giờ Việt Nam.
function startOfDay(value) {
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(value);
    const check = new Date(`${value}T00:00:00.000Z`);

    if (
        !valid ||
        Number.isNaN(check.getTime()) ||
        check.toISOString().slice(0, 10) !== value
    ) {
        throw new ApiError(400, "Ngày lọc không hợp lệ, sử dụng YYYY-MM-DD");
    }

    return new Date(`${value}T00:00:00+07:00`);
}

// Chỉ trả những trường được phép, không trả mật khẩu.
function cleanChanges(value, moduleName) {
    const allowed = new Set(
        Object.hasOwn(safeFields, moduleName) ? safeFields[moduleName] : [],
    );

    const cleanValue = (item) => {
        if (["string", "boolean"].includes(typeof item)) {
            return item;
        }

        return typeof item === "number" && Number.isFinite(item) ? item : null;
    };

    return (Array.isArray(value) ? value : [])
        .filter((item) => item && allowed.has(item.Truong))
        .map((item) => ({
            Truong: item.Truong,
            Truoc: cleanValue(item.Truoc),
            Sau: cleanValue(item.Sau),
        }));
}

class NhatKyQueryService {
    constructor(db) {
        this.db = db;
        this.NhatKy = db.collection("NhatKyThaoTac");
    }

    async ensureIndexes() {
        if (!indexTasks.has(this.db)) {
            const task = this.NhatKy.createIndexes([
                {
                    key: { ThoiGian: -1, _id: -1 },
                    name: "audit_time",
                },
                {
                    key: {
                        "NguoiThucHien.MSNV": 1,
                        ThoiGian: -1,
                        _id: -1,
                    },
                    name: "audit_actor_time",
                },
                {
                    key: { ChucNang: 1, ThoiGian: -1, _id: -1 },
                    name: "audit_module_time",
                },
            ]).catch((error) => {
                indexTasks.delete(this.db);
                throw error;
            });

            indexTasks.set(this.db, task);
        }

        await indexTasks.get(this.db);
    }

    async findAll(query = {}) {
        const keys = [
            "page",
            "limit",
            "msnv",
            "chucnang",
            "hanhdong",
            "trangthai",
            "tungay",
            "denngay",
        ];

        if (Object.keys(query).some((key) => !keys.includes(key))) {
            throw new ApiError(400, "Bộ lọc có tham số không được hỗ trợ");
        }

        for (const key of keys) {
            if (
                query[key] !== undefined &&
                (typeof query[key] !== "string" || query[key].length > 100)
            ) {
                throw new ApiError(
                    400,
                    "Tham số lọc phải là chuỗi, tối đa 100 ký tự",
                );
            }
        }

        const requestedPage = positiveInteger(query.page, 1, 1000000);
        const limit = positiveInteger(query.limit, 10, 50);
        const filter = {};

        const msnv = (query.msnv || "").trim().toUpperCase();

        if (msnv) {
            if (!/^[A-Z0-9_-]{1,30}$/.test(msnv)) {
                throw new ApiError(400, "Mã nhân viên không hợp lệ");
            }

            filter["NguoiThucHien.MSNV"] = msnv;
        }

        for (const [key, field, allowed] of [
            ["chucnang", "ChucNang", modules],
            ["hanhdong", "HanhDong", actions],
            ["trangthai", "TrangThai", statuses],
        ]) {
            if (query[key]) {
                if (!allowed.includes(query[key])) {
                    throw new ApiError(
                        400,
                        "Chức năng, hành động hoặc trạng thái không hợp lệ",
                    );
                }

                filter[field] = query[key];
            }
        }

        const from = query.tungay ? startOfDay(query.tungay) : null;
        const to = query.denngay ? startOfDay(query.denngay) : null;

        if (from && to && from > to) {
            throw new ApiError(400, "Từ ngày không được sau đến ngày");
        }

        if (from || to) {
            filter.ThoiGian = {};

            if (from) filter.ThoiGian.$gte = from;

            if (to) {
                filter.ThoiGian.$lt = new Date(to.getTime() + 86400000);
            }
        }

        await this.ensureIndexes();

        const total = await this.NhatKy.countDocuments(filter);
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const page = Math.min(requestedPage, totalPages);

        const documents = await this.NhatKy.find(filter, {
            projection: {
                MaNhatKy: 1,
                ThoiGian: 1,
                ThoiGianHoanTat: 1,
                "NguoiThucHien.MSNV": 1,
                "NguoiThucHien.HoTenNV": 1,
                "NguoiThucHien.ChucVu": 1,
                ChucNang: 1,
                HanhDong: 1,
                MaDoiTuong: 1,
                TenDoiTuong: 1,
                TrangThai: 1,
                ThayDoi: 1,
                ThayDoiDuKien: 1,
            },
        })
            .sort({ ThoiGian: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .toArray();

        const items = documents.map((document) => ({
            ...document,

            ThayDoi: cleanChanges(document.ThayDoi, document.ChucNang),

            ThayDoiDuKien: cleanChanges(
                document.ThayDoiDuKien,
                document.ChucNang,
            ),
        }));

        return { items, total, page, limit, totalPages };
    }
}

module.exports = NhatKyQueryService;
