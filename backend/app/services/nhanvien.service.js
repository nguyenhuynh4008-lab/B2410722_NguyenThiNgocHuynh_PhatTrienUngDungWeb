// Service thao tác với dữ liệu nhân viên.
class NhanVienService {
    constructor(db) {
        // Truy cập collection NhanVien.
        this.NhanVien = db.collection("NhanVien");
    }

    // Tìm tài khoản theo mã nhân viên.
    async findByMSNV(msnv) {
        return await this.NhanVien.findOne({
            MSNV: msnv,
        });
    }
}

// Xuất lớp để Controller sử dụng.
module.exports = NhanVienService;
