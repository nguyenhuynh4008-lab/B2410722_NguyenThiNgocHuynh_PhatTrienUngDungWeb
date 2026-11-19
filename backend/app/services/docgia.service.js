// Nạp thư viện băm mật khẩu.
const bcrypt = require("bcryptjs");

// Nạp hàm tạo mã ngẫu nhiên.
// node:crypto: Là module có sẵn của Node.js, cung cấp các chức năng liên quan đến bảo mật và mã hóa.
// - randomUUID: Hàm tạo ra một mã định danh ngẫu nhiên, gần như không trùng nhau.
const { randomUUID } = require("node:crypto");

class DocGiaService {
    constructor(db) {
        // Truy cập collection độc giả.
        this.DocGia = db.collection("DocGia");
    }

    // Đăng ký tài khoản độc giả.
    async register(data) {
        // Băm mật khẩu; 12 là mức chi phí xử lý.
        const passwordHash = await bcrypt.hash(data.Password, 12);

        // Chỉ lấy những thuộc tính được phép lưu.
        const document = {
            // DG-: Tiền tố để nhận biết đây là mã độc giả.
            MaDocGia: `DG-${randomUUID()}`,
            HoLot: data.HoLot,
            Ten: data.Ten,
            NgaySinh: data.NgaySinh,
            Phai: data.Phai,
            DiaChi: data.DiaChi,
            DienThoai: data.DienThoai,
            Email: data.Email,
            Password: passwordHash,
            // trang thai active: dang hoat dong
            TrangThai: "active",
        };

        // Lưu hồ sơ và tài khoản vào MongoDB.
        await this.DocGia.insertOne(document);

        // Trả thông tin cần thiết, không trả mật khẩu.
        return {
            MaDocGia: document.MaDocGia,
            HoLot: document.HoLot,
            Ten: document.Ten,
            Email: document.Email,
        };
    }
    // Tìm tài khoản độc giả theo email.
    async findByEmail(email) {
        return await this.DocGia.findOne({
            Email: email,
        });
    }

    // Tìm độc giả theo mã, không lấy mật khẩu.
    async findByCode(maDocGia) {
        return await this.DocGia.findOne(
            {
                MaDocGia: maDocGia,
            },
            {
                // projection dùng để quy định những trường nào được lấy hoặc loại bỏ khỏi kết quả truy vấn.
                projection: {
                    Password: 0,
                },
            },
        );
    }

    // Cập nhật hồ sơ của độc giả theo mã đã xác thực.
    async updateProfile(maDocGia, data) {
        return await this.DocGia.findOneAndUpdate(
            {
                MaDocGia: maDocGia,
            },
            {
                // Chỉ cho sửa các thuộc tính hồ sơ được phép.
                $set: {
                    HoLot: data.HoLot,
                    Ten: data.Ten,
                    NgaySinh: data.NgaySinh,
                    Phai: data.Phai,
                    DiaChi: data.DiaChi,
                    DienThoai: data.DienThoai,
                },
            },
            {
                // Trả hồ sơ sau khi cập nhật.
                returnDocument: "after",
                includeResultMetadata: false,

                // Không lấy mật khẩu trong kết quả trả về.
                projection: {
                    Password: 0,
                },
            },
        );
    }

    // Đổi mật khẩu của độc giả.
    async updatePassword(maDocGia, currentHash, newPassword) {
        // Băm mật khẩu mới trước khi lưu.
        const newHash = await bcrypt.hash(newPassword, 12);

        const result = await this.DocGia.updateOne(
            {
                MaDocGia: maDocGia,
                TrangThai: "active",
                Password: currentHash,
            },
            {
                $set: {
                    Password: newHash,
                },
            },
        );

        // matchedCount cho biết có bao nhiêu document khớp với điều kiện tìm kiếm.
        // Trả true nếu có tài khoản đáp ứng điều kiện cập nhật.
        return result.matchedCount === 1;
    }

    // Lấy danh sách độc giả, có thể tìm theo mã, tên hoặc email.
    async findAll(keyword = "") {
        let filter = {};

        if (keyword) {
            // Để các ký tự đặc biệt được hiểu là văn bản thông thường.
            const escapedKeyword = keyword.replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&",
            );

            filter = {
                $or: [
                    {
                        MaDocGia: {
                            // Tìm kiếm
                            $regex: escapedKeyword,
                            // không phân biệt chữ hoa/thường
                            $options: "i",
                        },
                    },
                    {
                        HoLot: {
                            $regex: escapedKeyword,
                            $options: "i",
                        },
                    },
                    {
                        Ten: {
                            $regex: escapedKeyword,
                            $options: "i",
                        },
                    },
                    {
                        Email: {
                            $regex: escapedKeyword,
                            $options: "i",
                        },
                    },
                ],
            };
        }

        return await this.DocGia.find(filter, {
            projection: {
                Password: 0,
            },
        })
            .sort({ Ten: 1, HoLot: 1 })
            .toArray();
    }

    // Khóa hoặc mở khóa tài khoản độc giả.
    async updateStatus(maDocGia, trangThai) {
        return await this.DocGia.findOneAndUpdate(
            {
                MaDocGia: maDocGia,
            },
            {
                $set: {
                    TrangThai: trangThai,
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
    }
}

module.exports = DocGiaService;
