class NhaXuatBanService {
    constructor(db) {
        this.NhaXuatBan = db.collection("NhaXuatBan");
        this.Sach = db.collection("Sach");
    }

    // Lấy danh sách nhà xuất bản.
    async findAll() {
        // {} là điều kiện tìm kiếm rỗng, nghĩa là không có điều kiện lọc.
        // Phương thức find() trả về một đối tượng con trỏ (Cursor), chứ chưa trực tiếp trả về một mảng JavaScript thông thường.
        // toArray() có nhiệm vụ lấy các document từ Cursor và chuyển chúng thành một mảng.
        return await this.NhaXuatBan.find({}).sort({ MaNXB: 1 }).toArray();
    }

    // Thêm nhà xuất bản.
    async create(data) {
        const document = {
            MaNXB: data.MaNXB,
            TenNXB: data.TenNXB,
            DiaChi: data.DiaChi,
        };

        // insertOne(): Thêm một document vào collection.
        const result = await this.NhaXuatBan.insertOne(document);

        return {
            // lấy tất cả thuộc tính bên trong document
            ...document,
            _id: result.insertedId,
        };
    }

    // Cập nhật tên và địa chỉ, giữ nguyên mã.
    async update(maNXB, data) {
        // findOneAndUpdate(): Tìm một document phù hợp với điều kiện, sau đó cập nhật document đó.
        return await this.NhaXuatBan.findOneAndUpdate(
            { MaNXB: maNXB },
            {
                $set: {
                    TenNXB: data.TenNXB,
                    DiaChi: data.DiaChi,
                },
            },
            {
                // trả dữ liệu sau khi sửa.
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

        // deletedCount là số document đã bị xóa.
        return result.deletedCount;
    }
}

module.exports = NhaXuatBanService;
