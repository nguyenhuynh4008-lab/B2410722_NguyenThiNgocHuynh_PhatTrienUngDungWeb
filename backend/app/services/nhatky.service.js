const { randomUUID } = require("node:crypto");
const ApiError = require("../api-error");

const fieldsByModule = {
    sach: [
        "MaSach",
        "TenSach",
        "DonGia",
        "SoQuyen",
        "NamXuatBan",
        "MaNXB",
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

// Đối chiếu dữ liệu trước và sau.
function getChanges(moduleName, before, after) {
    return fieldsByModule[moduleName].flatMap((field) => {
        const oldValue = before?.[field] ?? null;
        const newValue = after?.[field] ?? null;

        if (oldValue === newValue) {
            return [];
        }

        return [
            {
                Truong: field,
                Truoc: oldValue,
                Sau: newValue,
            },
        ];
    });
}

class NhatKyService {
    constructor(db) {
        this.NhatKy = db.collection("NhatKyThaoTac");
    }

    hasChanges(moduleName, before, after) {
        return getChanges(moduleName, before, after).length > 0;
    }

    async run(actor, info, operation) {
        if (typeof actor?.MSNV !== "string" || !actor.MSNV.trim()) {
            throw new ApiError(401, "Không xác định được nhân viên thực hiện");
        }

        if (!Object.hasOwn(fieldsByModule, info.ChucNang)) {
            throw new ApiError(400, "Chức năng chưa được cấu hình ghi nhật ký");
        }

        const entry = {
            MaNhatKy: `NK-${randomUUID()}`,
            ThoiGian: new Date(),

            NguoiThucHien: {
                MSNV: actor.MSNV,
                HoTenNV: actor.HoTenNV ?? "",
                ChucVu: actor.ChucVu ?? "",
            },

            ChucNang: info.ChucNang,
            HanhDong: info.HanhDong,
            MaDoiTuong: info.MaDoiTuong,
            TenDoiTuong: info.TenDoiTuong,

            TrangThai: "pending",

            ThayDoiDuKien: getChanges(info.ChucNang, info.Truoc, info.Sau),
        };

        // Lưu bản ghi ban đầu trước khi thay đổi sách.
        await this.NhatKy.insertOne(entry);

        let result;

        try {
            result = await operation();
        } catch (error) {
            // Không đánh dấu thành công khi thao tác bị lỗi.
            try {
                await this.NhatKy.updateOne(
                    {
                        MaNhatKy: entry.MaNhatKy,
                        TrangThai: "pending",
                    },
                    {
                        $set: {
                            TrangThai:
                                error.code === 11000 ? "failed" : "unconfirmed",
                            ThoiGianHoanTat: new Date(),
                        },
                    },
                );
            } catch {
                console.error("Chưa chốt được nhật ký:", entry.MaNhatKy);
            }

            throw error;
        }

        try {
            const completed = await this.NhatKy.updateOne(
                {
                    MaNhatKy: entry.MaNhatKy,
                    TrangThai: "pending",
                },
                {
                    $set: {
                        TrangThai: "success",
                        ThoiGianHoanTat: new Date(),

                        ThayDoi: getChanges(info.ChucNang, info.Truoc, result),
                    },

                    $unset: {
                        ThayDoiDuKien: "",
                    },
                },
            );

            if (completed.matchedCount !== 1) {
                console.error(
                    "Không tìm thấy nhật ký để chốt:",
                    entry.MaNhatKy,
                );
            }
        } catch {
            // Sách đã cập nhật thành công.
            // Giữ kết quả, nhật ký còn pending để kiểm tra.
            console.error("Chưa chốt được nhật ký:", entry.MaNhatKy);
        }

        return result;
    }
}

module.exports = NhatKyService;
