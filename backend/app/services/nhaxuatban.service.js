class NhaXuatBanService {
    constructor(db) {
        this.NhaXuatBan = db.collection("NhaXuatBan");
        this.Sach = db.collection("Sach");
    }

    // Lấy danh sách nhà xuất bản.
    async findAll() {
        return await this.NhaXuatBan.find({}).sort({ MaNXB: 1 }).toArray();
    }

    // Thêm nhà xuất bản.
    async create(data) {
        const document = {
            MaNXB: data.MaNXB,
            TenNXB: data.TenNXB,
            DiaChi: data.DiaChi,
        };

        const result = await this.NhaXuatBan.insertOne(document);

        return {
            ...document,
            _id: result.insertedId,
        };
    }

    // Cập nhật tên và địa chỉ, giữ nguyên mã.
    async update(maNXB, data) {
        return await this.NhaXuatBan.findOneAndUpdate(
            { MaNXB: maNXB },
            {
                $set: {
                    TenNXB: data.TenNXB,
                    DiaChi: data.DiaChi,
                },
            },
            {
                returnDocument: "after",
                includeResultMetadata: false,
            },
        );
    }

    // Kiểm tra có sách thuộc nhà xuất bản này không.
    async isUsed(maNXB) {
        const book = await this.Sach.findOne({
            MaNXB: maNXB,
        });

        return book !== null;
    }

    // Xóa nhà xuất bản theo mã.
    async delete(maNXB) {
        const result = await this.NhaXuatBan.deleteOne({
            MaNXB: maNXB,
        });

        return result.deletedCount;
    }
}

module.exports = NhaXuatBanService;
