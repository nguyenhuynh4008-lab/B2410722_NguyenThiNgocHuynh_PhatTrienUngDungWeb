// Lỗi có mã HTTP và thông báo do ứng dụng chủ động tạo.
// extends: Dùng để kế thừa một lớp khác.
// Error: Lớp lỗi có sẵn trong JavaScript.
class ApiError extends Error {
    // statusCode: Tham số nhận mã trạng thái HTTP.
    // message: Tham số nhận nội dung thông báo lỗi.
    constructor(statusCode, message) {
        // câu lệnh gọi hàm khởi tạo của lớp cha Error.
        // Vì ApiError kế thừa Error nên cần gọi super() trước khi sử dụng this trong constructor.
        super(message);

        this.statusCode = statusCode;
    }
}

module.exports = ApiError;
