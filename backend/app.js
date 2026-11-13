const express = require("express");
const cors = require("cors");

const nhaXuatBanRouter = require("./app/routes/nhaxuatban.route");
const sachRouter = require("./app/routes/sach.route");

const app = express();

app.use(
    cors({
        origin: "http://localhost:3001",
    }),
);

app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        message: "Chào mừng đến với API quản lý mượn sách",
    });
});

// Các API nhà xuất bản.
app.use("/api/nhaxuatban", nhaXuatBanRouter);

// Các API sách.
app.use("/api/sach", sachRouter);

// Xử lý đường dẫn không tồn tại.
app.use((req, res) => {
    res.status(404).json({
        message: "Không tìm thấy đường dẫn",
    });
});

// Xử lý lỗi.
app.use((error, req, res, next) => {
    console.error(error);

    res.status(500).json({
        message: "Đã xảy ra lỗi phía máy chủ",
    });
});

module.exports = app;
