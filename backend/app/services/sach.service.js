class SachService {
    constructor(db) {
        this.Sach = db.collection("Sach");
        this.NhaXuatBan = db.collection("NhaXuatBan");
    }

    // Lấy danh sách sách.
    async findAll() {
        return await this.Sach.find({}).sort({ MaSach: 1 }).toArray();
    }

    // Kiểm tra nhà xuất bản tồn tại.
    async findPublisher(maNXB) {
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
}

module.exports = SachService;
