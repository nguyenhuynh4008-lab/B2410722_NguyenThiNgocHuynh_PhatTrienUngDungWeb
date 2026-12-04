const express = require("express");
const cors = require("cors");

const nhaXuatBanRouter = require("./app/routes/nhaxuatban.route");
const sachRouter = require("./app/routes/sach.route");
const authRouter = require("./app/routes/auth.route");
const docGiaRouter = require("./app/routes/docgia.route");
const yeuCauMuonRouter = require("./app/routes/yeucaumuon.route");
const ApiError = require("./app/api-error");
const theoDoiMuonRouter = require("./app/routes/theodoimuon.route");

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
app.use("/api/yeucaumuon", yeuCauMuonRouter);
app.use("/api/muonsach", theoDoiMuonRouter);
app.use("/api/nhanvien", require("./app/routes/nhanvien.route"));
app.use("/api/nhatky", require("./app/routes/nhatky.route"));
app.use("/api/dubao", require("./app/routes/dubao.route"));
// Xử lý đường dẫn không tồn tại.
app.use((req, res) => {
    res.status(404).json({
        message: "Không tìm thấy đường dẫn",
    });
});

// Xử lý lỗi do các Controller chuyển đến.
app.use((error, req, res, next) => {
    // Lỗi nghiệp vụ: trả mã và thông báo đã được chủ động thiết lập.
    if (error instanceof ApiError) {
        return res.status(error.statusCode).json({
            message: error.message,
        });
    }

    // Lỗi ngoài dự kiến: ghi chi tiết ở Terminal.
    console.error(error);

    return res.status(500).json({
        message: "Đã xảy ra lỗi phía máy chủ",
    });
});

module.exports = app;
