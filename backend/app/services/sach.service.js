const runInventoryTask = require("../utils/inventory-queue");
const ApiError = require("../api-error");

class SachService {
    constructor(db) {
        this.Sach = db.collection("Sach");
        this.NhaXuatBan = db.collection("NhaXuatBan");
        this.db = db;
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
                        "NguonGoc/TacGia": {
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
    async create(data) {
        const document = {
            MaSach: data.MaSach,
            TenSach: data.TenSach,
            DonGia: data.DonGia,
            SoQuyen: data.SoQuyen,
            NamXuatBan: data.NamXuatBan,
            MaNXB: data.MaNXB,
            "NguonGoc/TacGia": data["NguonGoc/TacGia"],
        };

        const result = await this.Sach.insertOne(document);

        return {
            ...document,
            _id: result.insertedId,
        };
    }
    // Cập nhật sách, giữ nguyên mã sách.
    async update(maSach, data) {
        return await runInventoryTask(async () => {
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

            // Tổng số quyển không được thấp hơn số đang mượn và giữ.
            if (data.SoQuyen < borrowingCount + holdingCount) {
                throw new ApiError(
                    409,
                    "Số quyển không được thấp hơn số đang mượn và chờ nhận",
                );
            }

            return await this.Sach.findOneAndUpdate(
                { MaSach: maSach },
                {
                    $set: {
                        TenSach: data.TenSach,
                        DonGia: data.DonGia,
                        SoQuyen: data.SoQuyen,
                        NamXuatBan: data.NamXuatBan,
                        MaNXB: data.MaNXB,
                        "NguonGoc/TacGia": data["NguonGoc/TacGia"],
                    },
                },
                {
                    returnDocument: "after",
                    includeResultMetadata: false,
                },
            );
        });
    }
    // Tìm một sách theo mã.
    async findByCode(maSach) {
        return await this.Sach.findOne({
            MaSach: maSach,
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
