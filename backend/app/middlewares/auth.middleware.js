const jwt = require("jsonwebtoken");
const config = require("../config");
const MongoDB = require("../utils/mongodb.util");
const DocGiaService = require("../services/docgia.service");

// Kiểm tra đăng nhập của độc giả.
exports.verifyDocGia = async (req, res, next) => {
    // Đọc thông tin xác thực từ header của yêu cầu.
    const authorization = req.get("Authorization");

    // Yêu cầu header có dạng: Bearer <token>.
    // Nếu không có Header hoặc sai định dạng, server trả về HTTP 401.
    if (!authorization || !authorization.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Vui lòng đăng nhập để sử dụng chức năng này",
        });
    }

    // Bỏ phần "Bearer " để lấy riêng token.
    const token = authorization.slice(7).trim();

    let decoded;

    try {
        // Kiểm tra chữ ký và thời hạn của token.
        // Chỉ chấp nhận thuật toán ký HS256 đang sử dụng.
        decoded = jwt.verify(token, config.auth.jwtSecret, {
            algorithms: ["HS256"],
        });
    } catch (error) {
        // Token sai, bị sửa hoặc hết hạn.
        return res.status(401).json({
            message:
                "Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại",
        });
    }

    // Kiểm tra token có đúng thông tin độc giả cần thiết.
    if (
        !decoded ||
        typeof decoded !== "object" ||
        typeof decoded.MaDocGia !== "string" ||
        decoded.role !== "docgia"
    ) {
        return res.status(401).json({
            message: "Thông tin xác thực không hợp lệ",
        });
    }

    try {
        const docGiaService = new DocGiaService(MongoDB.db);

        // Lấy thông tin hiện tại từ database.
        const docGia = await docGiaService.findByCode(decoded.MaDocGia);

        if (!docGia) {
            return res.status(401).json({
                message: "Tài khoản không còn tồn tại",
            });
        }

        // Kiểm tra lại trạng thái để chặn cả token đã cấp trước lúc khóa.
        if (docGia.TrangThai !== "active") {
            return res.status(403).json({
                message: "Tài khoản đã bị khóa. Vui lòng liên hệ thư viện",
            });
        }

        // Gắn độc giả đã xác thực vào yêu cầu.
        req.docGia = docGia;

        // Cho phép chuyển sang hàm xử lý tiếp theo.
        return next();
    } catch (error) {
        // Lỗi truy vấn database chuyển đến middleware xử lý lỗi.
        return next(error);
    }
};
