// Nạp thư viện băm mật khẩu.
const bcrypt = require("bcryptjs");

// Nạp cấu hình kết nối MongoDB.
const config = require("../app/config");

// Nạp tiện ích kết nối database.
const MongoDB = require("../app/utils/mongodb.util");

// Nạp hàm tạo collection và chỉ mục.
const initializeDatabase = require("../app/utils/database.init");

// Tạo tài khoản nhân viên ban đầu.
async function createStaff() {
    try {
        // Kết nối đến database của dự án.
        const db = await MongoDB.connect(config.db.uri, config.db.name);

        // gọi hàm khởi tạo database và chờ hàm chạy xong trước khi tạo nhân viên.
        await initializeDatabase(db);

        // Mật khẩu mẫu để thử chương trình.
        const password = "Nhanvien@123";

        // Băm mật khẩu trước khi lưu.
        const passwordHash = await bcrypt.hash(password, 12);

        const staff = {
            MSNV: "NV001",
            HoTenNV: "Nhân viên thư viện",
            Password: passwordHash,
            ChucVu: "Nhân viên quản lý",
            DiaChi: "Cần Thơ",
            SoDienThoai: "0900000001",
            TrangThai: "active",
        };

        // Chỉ thêm nếu chưa có mã NV001.
        // Không ghi đè thông tin hay mật khẩu tài khoản đã tồn tại.
        const result = await db.collection("NhanVien").updateOne(
            {
                MSNV: staff.MSNV,
            },
            {
                // Chỉ ghi các thông tin này khi tạo bản ghi mới
                $setOnInsert: staff,
            },
            {
                // Nếu chưa tìm thấy thì thêm mới
                upsert: true,
            },
        );

        // upsertedCount là số bản ghi mới được tạo bởi thao tác upsert. Nếu bằng 1, tài khoản vừa được thêm thành công.
        if (result.upsertedCount === 1) {
            console.log("Đã tạo tài khoản nhân viên NV001");
        } else {
            console.log("Nhân viên NV001 đã tồn tại. Không thay đổi dữ liệu");
        }
    } finally {
        // nếu có đối tượng kết nối MongoDB thì đóng nó và chờ đóng xong.
        // Đóng kết nối khi script kết thúc, kể cả khi có lỗi.
        if (MongoDB.client) {
            await MongoDB.client.close();
        }
    }
}

// Gọi hàm tạo tài khoản và xử lý lỗi.
createStaff().catch((error) => {
    console.error("Không thể tạo tài khoản nhân viên:", error.message);
    // đánh dấu chương trình kết thúc có lỗi.
    process.exitCode = 1;
});
