const bcrypt = require("bcryptjs");
const ApiError = require("../api-error");
const runStaffTask = require("../utils/staff-queue");
const NhatKyService = require("./nhatky.service");
const normalizeStaffExtras = require("../utils/staff-profile");

class NhanVienService {
    constructor(db) {
        this.NhanVien = db.collection("NhanVien");
        this.NhatKy = new NhatKyService(db);
    }

    // Hàm đăng nhập cần đọc bản băm mật khẩu.
    async findByMSNV(msnv) {
        return await this.NhanVien.findOne({
            MSNV: msnv,
        });
    }

    // Chỉ chọn các thông tin được phép trả về frontend.
    toPublicProfile(document) {
        if (!document) {
            return null;
        }

        return {
            MSNV: document.MSNV,
            HoTenNV: document.HoTenNV,

            NgaySinh: document.NgaySinh ?? null,
            Phai: document.Phai ?? null,
            NgayVaoLam: document.NgayVaoLam ?? null,

            ChucVu: document.ChucVu,
            DiaChi: document.DiaChi,
            SoDienThoai: document.SoDienThoai,
            TrangThai: document.TrangThai,
        };
    }

    // Xem danh sách hoặc tìm kiếm.
    async findAll(keyword = "") {
        let filter = {};

        if (keyword) {
            const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

            filter = {
                $or: ["MSNV", "HoTenNV", "ChucVu", "SoDienThoai"].map(
                    (field) => ({
                        [field]: {
                            $regex: escaped,
                            $options: "i",
                        },
                    }),
                ),
            };
        }

        const documents = await this.NhanVien.find(filter, {
            projection: { Password: 0 },
        })
            .sort({ MSNV: 1 })
            .toArray();

        return documents.map((item) => this.toPublicProfile(item));
    }

    // Xem hồ sơ, không trả mật khẩu.
    async findPublicByMSNV(msnv) {
        return this.toPublicProfile(await this.findByMSNV(msnv));
    }

    // Kiểm tra lại người thực hiện khi đến lượt cập nhật.
    async requireManager(actorMSNV) {
        const actor = await this.findByMSNV(actorMSNV);

        if (
            !actor ||
            actor.TrangThai !== "active" ||
            actor.ChucVu !== "Quản lý"
        ) {
            throw new ApiError(403, "Tài khoản không còn quyền quản lý");
        }

        // Trả thông tin người thực hiện, không có mật khẩu.
        return this.toPublicProfile(actor);
    }

    // Không làm mất tài khoản quản lý đang hoạt động cuối cùng.
    async protectLastManager(target, newPosition, newStatus) {
        const wasActiveManager =
            target.ChucVu === "Quản lý" && target.TrangThai === "active";

        const staysActiveManager =
            newPosition === "Quản lý" && newStatus === "active";

        if (wasActiveManager && !staysActiveManager) {
            const count = await this.NhanVien.countDocuments({
                ChucVu: "Quản lý",
                TrangThai: "active",
            });

            if (count <= 1) {
                throw new ApiError(
                    409,
                    "Phải giữ ít nhất một tài khoản quản lý đang hoạt động",
                );
            }
        }
    }

    // Tạo tài khoản.
    async create(actorMSNV, data) {
        const extras = normalizeStaffExtras(data);
        const passwordHash = await bcrypt.hash(data.Password, 12);

        return await runStaffTask(async () => {
            const actor = await this.requireManager(actorMSNV);

            const document = {
                MSNV: data.MSNV,
                HoTenNV: data.HoTenNV,
                ChucVu: data.ChucVu,
                DiaChi: data.DiaChi,
                SoDienThoai: data.SoDienThoai,
                Password: passwordHash,
                TrangThai: "active",
                NgaySinh: extras.NgaySinh ?? null,
                Phai: extras.Phai ?? null,
                NgayVaoLam: extras.NgayVaoLam ?? null,
            };

            return await this.NhatKy.run(
                actor,
                {
                    ChucNang: "nhanvien",
                    HanhDong: "create",
                    MaDoiTuong: document.MSNV,
                    TenDoiTuong: document.HoTenNV,
                    Truoc: null,
                    Sau: this.toPublicProfile(document),
                },
                async () => {
                    await this.NhanVien.insertOne(document);

                    return this.toPublicProfile(document);
                },
            );
        });
    }
    // Sửa hồ sơ, giữ nguyên mã nhân viên và mật khẩu.
    async update(actorMSNV, msnv, data) {
        return await runStaffTask(async () => {
            const actor = await this.requireManager(actorMSNV);

            const target = await this.findByMSNV(msnv);

            if (!target) {
                throw new ApiError(404, "Không tìm thấy nhân viên");
            }

            await this.protectLastManager(
                target,
                data.ChucVu,
                target.TrangThai,
            );

            const before = this.toPublicProfile(target);

            const changes = {
                HoTenNV: data.HoTenNV,
                ChucVu: data.ChucVu,
                DiaChi: data.DiaChi,
                SoDienThoai: data.SoDienThoai,

                ...normalizeStaffExtras(data, before),
            };

            const after = {
                ...before,
                ...changes,
            };

            if (!this.NhatKy.hasChanges("nhanvien", before, after)) {
                return before;
            }

            return await this.NhatKy.run(
                actor,
                {
                    ChucNang: "nhanvien",
                    HanhDong: "update",
                    MaDoiTuong: msnv,
                    TenDoiTuong: after.HoTenNV,
                    Truoc: before,
                    Sau: after,
                },
                async () => {
                    const document = await this.NhanVien.findOneAndUpdate(
                        {
                            _id: target._id,
                            ChucVu: target.ChucVu,
                            TrangThai: target.TrangThai,
                        },
                        {
                            $set: changes,
                        },
                        {
                            returnDocument: "after",
                            includeResultMetadata: false,
                            projection: {
                                Password: 0,
                            },
                        },
                    );

                    if (!document) {
                        throw new ApiError(
                            409,
                            "Tài khoản nhân viên đã thay đổi. Vui lòng tải lại",
                        );
                    }

                    return this.toPublicProfile(document);
                },
            );
        });
    }

    // Khóa hoặc mở khóa tài khoản.
    async updateStatus(actorMSNV, msnv, status) {
        return await runStaffTask(async () => {
            const actor = await this.requireManager(actorMSNV);

            if (actorMSNV === msnv && status === "blocked") {
                throw new ApiError(
                    409,
                    "Không thể tự khóa tài khoản đang sử dụng",
                );
            }

            const target = await this.findByMSNV(msnv);

            if (!target) {
                throw new ApiError(404, "Không tìm thấy nhân viên");
            }

            await this.protectLastManager(target, target.ChucVu, status);

            const before = this.toPublicProfile(target);

            if (before.TrangThai === status) {
                return before;
            }

            const after = {
                ...before,
                TrangThai: status,
            };

            return await this.NhatKy.run(
                actor,
                {
                    ChucNang: "nhanvien",

                    HanhDong: status === "blocked" ? "block" : "unblock",

                    MaDoiTuong: msnv,
                    TenDoiTuong: before.HoTenNV,
                    Truoc: before,
                    Sau: after,
                },
                async () => {
                    const document = await this.NhanVien.findOneAndUpdate(
                        {
                            _id: target._id,
                            ChucVu: target.ChucVu,
                            TrangThai: target.TrangThai,
                        },
                        {
                            $set: {
                                TrangThai: status,
                            },
                        },
                        {
                            returnDocument: "after",
                            includeResultMetadata: false,
                            projection: {
                                Password: 0,
                            },
                        },
                    );

                    if (!document) {
                        throw new ApiError(
                            409,
                            "Tài khoản nhân viên đã thay đổi. Vui lòng tải lại",
                        );
                    }

                    return this.toPublicProfile(document);
                },
            );
        });
    }
}

module.exports = NhanVienService;
