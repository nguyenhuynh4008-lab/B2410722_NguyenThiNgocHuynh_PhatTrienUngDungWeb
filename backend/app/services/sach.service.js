class SachService {
    constructor(db) {
        this.Sach = db.collection("Sach");
        this.NhaXuatBan = db.collection("NhaXuatBan");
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
                // returnDocument: "after": trả dữ liệu sau khi sửa.
                // Không tìm thấy sách thì trả null, không tự tạo sách mới.
                returnDocument: "after",
                includeResultMetadata: false,
            },
        );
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
