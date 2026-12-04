const ApiError = require("../api-error");
const runInventoryTask = require("../utils/inventory-queue");
const NhatKyService = require("./nhatky.service");

class NhaXuatBanService {
    constructor(db) {
        this.NhaXuatBan = db.collection("NhaXuatBan");
        this.Sach = db.collection("Sach");
        this.NhatKy = new NhatKyService(db);
    }

    // Xem danh sách.
    async findAll() {
        return await this.NhaXuatBan.find({}).sort({ MaNXB: 1 }).toArray();
    }

    // Thêm nhà xuất bản.
    async create(data, actor) {
        const document = {
            MaNXB: data.MaNXB,
            TenNXB: data.TenNXB,
            DiaChi: data.DiaChi,
        };

        return await this.NhatKy.run(
            actor,
            {
                ChucNang: "nhaxuatban",
                HanhDong: "create",
                MaDoiTuong: document.MaNXB,
                TenDoiTuong: document.TenNXB,
                Truoc: null,
                Sau: document,
            },
            async () => {
                const result = await this.NhaXuatBan.insertOne(document);

                return {
                    ...document,
                    _id: result.insertedId,
                };
            },
        );
    }

    // Cập nhật tên và địa chỉ, giữ nguyên mã.
    async update(maNXB, data, actor) {
        return await runInventoryTask(async () => {
            const before = await this.NhaXuatBan.findOne({
                MaNXB: maNXB,
            });

            if (!before) {
                return null;
            }

            const changes = {
                TenNXB: data.TenNXB,
                DiaChi: data.DiaChi,
            };

            const after = {
                ...before,
                ...changes,
            };

            // Không thay đổi dữ liệu thì không tạo nhật ký mới.
            if (!this.NhatKy.hasChanges("nhaxuatban", before, after)) {
                return before;
            }

            return await this.NhatKy.run(
                actor,
                {
                    ChucNang: "nhaxuatban",
                    HanhDong: "update",
                    MaDoiTuong: maNXB,
                    TenDoiTuong: after.TenNXB,
                    Truoc: before,
                    Sau: after,
                },
                async () => {
                    const document = await this.NhaXuatBan.findOneAndUpdate(
                        { _id: before._id },
                        { $set: changes },
                        {
                            returnDocument: "after",
                            includeResultMetadata: false,
                        },
                    );

                    if (!document) {
                        throw new ApiError(
                            409,
                            "Nhà xuất bản đã thay đổi. Vui lòng tải lại",
                        );
                    }

                    return document;
                },
            );
        });
    }

    // Kiểm tra nhà xuất bản có sách hay không.
    async isUsed(maNXB) {
        const book = await this.Sach.findOne({
            MaNXB: maNXB,
        });

        return book !== null;
    }

    // Xóa nhà xuất bản chưa có sách.
    async delete(maNXB, actor) {
        return await runInventoryTask(async () => {
            const before = await this.NhaXuatBan.findOne({
                MaNXB: maNXB,
            });

            if (!before) {
                return 0;
            }

            if (await this.isUsed(maNXB)) {
                throw new ApiError(
                    409,
                    "Nhà xuất bản đang có sách, không thể xóa",
                );
            }

            await this.NhatKy.run(
                actor,
                {
                    ChucNang: "nhaxuatban",
                    HanhDong: "delete",
                    MaDoiTuong: maNXB,
                    TenDoiTuong: before.TenNXB,
                    Truoc: before,
                    Sau: null,
                },
                async () => {
                    const document = await this.NhaXuatBan.findOneAndDelete(
                        { _id: before._id },
                        {
                            includeResultMetadata: false,
                        },
                    );

                    if (!document) {
                        throw new ApiError(
                            409,
                            "Nhà xuất bản đã thay đổi. Vui lòng tải lại",
                        );
                    }

                    // Đã xóa nên dữ liệu sau thao tác là null.
                    return null;
                },
            );

            // Xóa thành công một nhà xuất bản.
            return 1;
        });
    }
}

module.exports = NhaXuatBanService;
