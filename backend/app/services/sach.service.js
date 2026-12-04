const runInventoryTask = require("../utils/inventory-queue");
const ApiError = require("../api-error");
const {
    recoverPendingSettlements,
    countRepairing,
} = require("../utils/loan-inventory");
const NhatKyService = require("./nhatky.service");

class SachService {
    constructor(db) {
        this.Sach = db.collection("Sach");
        this.NhaXuatBan = db.collection("NhaXuatBan");
        this.db = db;
        this.NhatKy = new NhatKyService(db);
    }

    // Lấy danh sách hoặc tìm sách theo tên, tác giả.
    async findAll(keyword = "") {
        // let: Khai báo biến có thể thay đổi giá trị.
        // filter: Biến chứa điều kiện tìm kiếm.
        // {}: Đối tượng rỗng, nghĩa là chưa có điều kiện lọc nào.
        let filter = {};

        if (keyword) {
            // thêm dấu \ phía trước ký tự đặc biệt để nó được hiểu là ký tự thông thường.
            const escapedKeyword = keyword.replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&",
            );

            filter = {
                $or: [
                    {
                        TenSach: {
                            $regex: escapedKeyword,
                            // Không phân biệt chữ hoa và chữ thường.
                            $options: "i",
                        },
                    },
                    {
                        TacGia: {
                            $regex: escapedKeyword,
                            $options: "i",
                        },
                    },
                ],
            };
        }
        // Tìm những tài liệu thỏa mãn điều kiện trong filter.
        return await this.Sach.find(filter).sort({ MaSach: 1 }).toArray();
    }

    // Kiểm tra nhà xuất bản tồn tại.
    async findPublisher(maNXB) {
        // findOne() không trả về true hoặc false như hàm isUsed() mà trả về cả document hoặc null.
        return await this.NhaXuatBan.findOne({
            MaNXB: maNXB,
        });
    }

    // Thêm sách.
    async create(data, actor) {
        const document = {
            MaSach: data.MaSach,
            TenSach: data.TenSach,
            DonGia: data.DonGia,
            SoQuyen: data.SoQuyen,
            NamXuatBan: data.NamXuatBan,
            MaNXB: data.MaNXB,
            TacGia: data.TacGia,
            AnhBia: data.AnhBia ?? "",
            MoTa: data.MoTa ?? "",
        };

        return await this.NhatKy.run(
            actor,
            {
                ChucNang: "sach",
                HanhDong: "create",
                MaDoiTuong: document.MaSach,
                TenDoiTuong: document.TenSach,
                Truoc: null,
                Sau: document,
            },
            async () => {
                const result = await this.Sach.insertOne(document);

                return {
                    ...document,
                    _id: result.insertedId,
                };
            },
        );
    }
    // Cập nhật sách, giữ nguyên mã sách.
    async update(maSach, data, actor) {
        return await runInventoryTask(async () => {
            await recoverPendingSettlements(this.db, maSach);
            const before = await this.findByCode(maSach);

            if (!before) {
                return null;
            }

            const repairingCount = await countRepairing(this.db, maSach);

            const borrowingCount = await this.db
                .collection("TheoDoiMuonSach")
                .countDocuments({
                    MaSach: maSach,
                    TrangThai: "borrowing",
                });

            const holdingCount = await this.db
                .collection("YeuCauMuonSach")
                .countDocuments({
                    MaSach: maSach,
                    TrangThai: "approved",
                    ConHieuLuc: true,
                    HanNhan: { $gte: new Date() },
                });

            if (data.SoQuyen < borrowingCount + holdingCount + repairingCount) {
                throw new ApiError(
                    409,
                    "Số quyển không được thấp hơn số đang mượn, chờ nhận và đang sửa",
                );
            }

            const changes = {
                TenSach: data.TenSach,
                DonGia: data.DonGia,
                SoQuyen: data.SoQuyen,
                NamXuatBan: data.NamXuatBan,
                MaNXB: data.MaNXB,
                TacGia: data.TacGia,
            };

            // Không gửi trường này thì giữ giá trị đang có.
            // Gửi chuỗi rỗng nghĩa là xóa nội dung của trường.
            if (data.AnhBia !== undefined) {
                changes.AnhBia = data.AnhBia;
            }

            if (data.MoTa !== undefined) {
                changes.MoTa = data.MoTa;
            }

            const after = {
                ...before,
                ...changes,
            };

            // Bấm lưu nhưng không đổi dữ liệu thì không tạo nhật ký mới.
            if (!this.NhatKy.hasChanges("sach", before, after)) {
                return before;
            }

            return await this.NhatKy.run(
                actor,
                {
                    ChucNang: "sach",
                    HanhDong: "update",
                    MaDoiTuong: maSach,
                    TenDoiTuong: after.TenSach,
                    Truoc: before,
                    Sau: after,
                },
                async () => {
                    const document = await this.Sach.findOneAndUpdate(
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
                            "Sách đã thay đổi. Vui lòng tải lại",
                        );
                    }

                    return document;
                },
            );
        });
    }

    async delete(maSach, actor) {
        return await runInventoryTask(async () => {
            const before = await this.findByCode(maSach);
            if (!before) return 0;

            const [request, loan] = await Promise.all([
                this.db
                    .collection("YeuCauMuonSach")
                    .findOne({ MaSach: maSach }),
                this.db
                    .collection("TheoDoiMuonSach")
                    .findOne({ MaSach: maSach }),
            ]);

            if (request || loan) {
                throw new ApiError(
                    409,
                    "Sách đã có yêu cầu hoặc lịch sử mượn, không thể xóa",
                );
            }

            await this.NhatKy.run(
                actor,
                {
                    ChucNang: "sach",
                    HanhDong: "delete",
                    MaDoiTuong: maSach,
                    TenDoiTuong: before.TenSach,
                    Truoc: before,
                    Sau: null,
                },
                async () => {
                    const result = await this.Sach.deleteOne({
                        _id: before._id,
                    });

                    if (result.deletedCount !== 1) {
                        throw new ApiError(
                            409,
                            "Sách đã thay đổi. Vui lòng tải lại",
                        );
                    }

                    return null;
                },
            );

            return 1;
        });
    }

    // Tìm một sách theo mã.
    async findByCode(maSach) {
        return await this.Sach.findOne({
            MaSach: maSach,
        });
    }
}

module.exports = SachService;
