// Nạp hàm tạo dữ liệu ngẫu nhiên để tạo khóa ký token.
const { randomBytes } = require("node:crypto");

const config = {
    app: {
        port: process.env.PORT || 3000,
    },

    db: {
        uri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017",

        name: process.env.MONGODB_DATABASE || "QuanLyMuonSach",
    },

    auth: {
        // Đọc khóa từ môi trường chạy nếu có.
        // Nếu chưa có, tạo khóa ngẫu nhiên cho lần chạy hiện tại.
        jwtSecret: process.env.JWT_SECRET || randomBytes(32).toString("hex"),

        // Token có hiệu lực trong 2 giờ.Token có hạn để giới hạn thời gian người khác có thể sử dụng nếu token bị lộ.
        jwtExpiresIn: "2h",
    },
};

module.exports = config;
