const express = require("express");
const cors = require("cors");

const nhaXuatBanRouter = require("./app/routes/nhaxuatban.route");
const sachRouter = require("./app/routes/sach.route");
const authRouter = require("./app/routes/auth.route");
const docGiaRouter = require("./app/routes/docgia.route");

const app = express();

// cho phép Frontend ở cổng 3001 gọi API của Backend thông qua trình duyệt
app.use(
    cors({
        origin: "http://localhost:3001",
    }),
);

// Cho phép Express đọc dữ liệu JSON mà frontend gửi lên và chuyển dữ liệu đó vào req.body.
app.use(express.json());

// Dấu / đại diện cho đường dẫn gốc của Backend.
// res.json():Dùng để gửi dữ liệu JSON về Client.
app.get("/", (req, res) => {
    res.json({
        message: "Chào mừng đến với API quản lý mượn sách",
    });
});

// Đăng ký các router.
app.use("/api/nhaxuatban", nhaXuatBanRouter);
app.use("/api/sach", sachRouter);
app.use("/api/auth", authRouter);
app.use("/api/docgia", docGiaRouter);

// Xử lý đường dẫn không tồn tại.
app.use((req, res) => {
    res.status(404).json({
        message: "Không tìm thấy đường dẫn",
    });
});

// Xử lý lỗi.
app.use((error, req, res, next) => {
    console.error(error);

    // Khi controller gọi next(error), Express chuyển lỗi đến đây và trả mã 500
    res.status(500).json({
        message: "Đã xảy ra lỗi phía máy chủ",
    });
});

module.exports = app;
