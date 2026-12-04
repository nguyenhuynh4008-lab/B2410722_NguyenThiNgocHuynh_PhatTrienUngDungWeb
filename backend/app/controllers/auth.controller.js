const DocGiaService = require("../services/docgia.service");
const MongoDB = require("../utils/mongodb.util");
const NhanVienService = require("../services/nhanvien.service");

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const config = require("../config");

exports.register = async (req, res, next) => {
    // Lấy thông tin từ nội dung yêu cầu.
    const { HoLot, Ten, NgaySinh, Phai, DiaChi, DienThoai, Email, Password } =
        req.body || {};

    // Gom các trường văn bản bắt buộc.
    const requiredTexts = [
        HoLot,
        Ten,
        NgaySinh,
        Phai,
        DiaChi,
        DienThoai,
        Email,
        Password,
    ];

    // Kiểm tra sai kiểu hoặc bỏ trống.
    if (
        requiredTexts.some(
            (value) => typeof value !== "string" || !value.trim(),
        )
    ) {
        return res.status(400).json({
            message: "Vui lòng nhập đầy đủ thông tin đăng ký",
        });
    }

    // Giới hạn độ dài thông tin cá nhân.
    if (
        HoLot.trim().length > 100 ||
        Ten.trim().length > 50 ||
        DiaChi.trim().length > 500
    ) {
        return res.status(400).json({
            message: "Họ tên hoặc địa chỉ quá dài",
        });
    }

    // Chuẩn hóa email thành chữ thường.
    const email = Email.trim().toLowerCase();

    // Kiểm tra định dạng và độ dài email.
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({
            message: "Email không hợp lệ",
        });
    }

    // Kiểm tra độ dài tối thiểu.
    if (Password.length < 8) {
        return res.status(400).json({
            message: "Mật khẩu phải có ít nhất 8 ký tự",
        });
    }

    // Kiểm tra giới hạn đầu vào của bcrypt: tối đa 72 byte.
    if (Buffer.byteLength(Password, "utf8") > 72) {
        return res.status(400).json({
            message: "Mật khẩu quá dài. Vui lòng dùng mật khẩu ngắn hơn",
        });
    }

    // Điện thoại gồm đúng 10 chữ số, bắt đầu bằng số 0.
    if (!/^0[0-9]{9}$/.test(DienThoai.trim())) {
        return res.status(400).json({
            message: "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0",
        });
    }

    // Kiểm tra giá trị giới tính.
    if (!["Nam", "Nữ", "Khác"].includes(Phai.trim())) {
        return res.status(400).json({
            message: "Giới tính không hợp lệ",
        });
    }

    // Kiểm tra cách viết ngày sinh.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(NgaySinh)) {
        return res.status(400).json({
            message: "Ngày sinh phải có dạng YYYY-MM-DD",
        });
    }

    // Chuyển ngày sinh thành đối tượng Date để kiểm tra.
    const birthDate = new Date(`${NgaySinh}T00:00:00.000Z`);

    // Không chấp nhận ngày không tồn tại hoặc ngày tương lai.
    if (
        // Nếu ngày hợp lệ, kết quả là một số.Nếu ngày không hợp lệ, kết quả là NaN
        // birthDate.toISOString():Chuyển đối tượng Date thành chuỗi theo định dạng ISO 8601.(2004-05-20T00:00:00.000Z)
        // slice() dùng để cắt lấy một phần của chuỗi.(2004-05-20)
        // JavaScript đôi khi tự điều chỉnh những ngày không tồn tại thành ngày khác nên phải kiểm tra có phải là ngày người dùng nhập
        Number.isNaN(birthDate.getTime()) ||
        birthDate.toISOString().slice(0, 10) !== NgaySinh ||
        // new Date(): Lấy thời điểm hiện tại của máy chủ.
        birthDate > new Date()
    ) {
        return res.status(400).json({
            message: "Ngày sinh không hợp lệ hoặc nằm trong tương lai",
        });
    }

    try {
        // Tạo service sử dụng database đã kết nối.
        const docGiaService = new DocGiaService(MongoDB.db);

        // Chuẩn hóa thông tin và đăng ký.
        // Giữ nguyên mật khẩu, không trim mật khẩu.
        const document = await docGiaService.register({
            HoLot: HoLot.trim(),
            Ten: Ten.trim(),
            NgaySinh,
            Phai: Phai.trim(),
            DiaChi: DiaChi.trim(),
            DienThoai: DienThoai.trim(),
            Email: email,
            Password,
        });

        // 201 nghĩa là tạo dữ liệu thành công.
        return res.status(201).json({
            message: "Đăng ký thành công",
            docgia: document,
        });
    } catch (error) {
        // MongoDB báo trùng giá trị có chỉ mục duy nhất.
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Thông tin tài khoản đã tồn tại",
            });
        }

        // Chuyển lỗi khác đến middleware xử lý lỗi.
        return next(error);
    }
};

// Đăng nhập tài khoản độc giả.
exports.login = async (req, res, next) => {
    // Lấy email và mật khẩu người dùng gửi lên.
    const { Email, Password } = req.body || {};

    // Kiểm tra kiểu dữ liệu và thông tin bắt buộc.
    if (
        typeof Email !== "string" ||
        typeof Password !== "string" ||
        !Email.trim() ||
        !Password.trim()
    ) {
        return res.status(400).json({
            message: "Vui lòng nhập email và mật khẩu",
        });
    }

    // Giới hạn độ dài dữ liệu đầu vào.
    if (Email.trim().length > 254 || Buffer.byteLength(Password, "utf8") > 72) {
        return res.status(400).json({
            message: "Thông tin đăng nhập không hợp lệ",
        });
    }

    // Chuẩn hóa giống lúc đăng ký.
    const email = Email.trim().toLowerCase();

    try {
        const docGiaService = new DocGiaService(MongoDB.db);

        // Tìm tài khoản theo email.
        const docGia = await docGiaService.findByEmail(email);

        if (!docGia) {
            return res.status(401).json({
                message: "Email hoặc mật khẩu không đúng",
            });
        }

        // So sánh mật khẩu vừa nhập với bản băm trong MongoDB.
        // Không trim hoặc tự băm lại mật khẩu để so sánh.
        const isPasswordValid = await bcrypt.compare(Password, docGia.Password);

        if (!isPasswordValid) {
            return res.status(401).json({
                message: "Email hoặc mật khẩu không đúng",
            });
        }

        // Chỉ cho tài khoản đang hoạt động đăng nhập.
        if (docGia.TrangThai !== "active") {
            return res.status(403).json({
                message: "Tài khoản đã bị khóa. Vui lòng liên hệ thư viện",
            });
        }

        // Tạo token chứa mã độc giả và vai trò.
        const token = jwt.sign(
            {
                MaDocGia: docGia.MaDocGia,
                role: "docgia",
            },
            // Lấy khóa từ app/config/index.js. Backend dùng khóa này để tạo chữ ký và kiểm tra token ở những yêu cầu sau.
            config.auth.jwtSecret,
            {
                // Lấy thời hạn từ cấu hình
                expiresIn: config.auth.jwtExpiresIn,
            },
        );

        // Chỉ trả các thông tin cần thiết, không trả mật khẩu.
        return res.json({
            message: "Đăng nhập thành công",
            token,
            docgia: {
                MaDocGia: docGia.MaDocGia,
                HoLot: docGia.HoLot,
                Ten: docGia.Ten,
                Email: docGia.Email,
            },
        });
    } catch (error) {
        return next(error);
    }
};

// Trả thông tin độc giả đã được middleware xác thực.Hàm này không cần tìm lại tài khoản vì middleware đã làm và lưu vào req.docGia.
exports.getMe = (req, res) => {
    const docGia = req.docGia;

    // Chỉ trả những thông tin hồ sơ cần thiết.
    return res.json({
        docgia: {
            MaDocGia: docGia.MaDocGia,
            HoLot: docGia.HoLot,
            Ten: docGia.Ten,
            NgaySinh: docGia.NgaySinh,
            Phai: docGia.Phai,
            DiaChi: docGia.DiaChi,
            DienThoai: docGia.DienThoai,
            Email: docGia.Email,
            TrangThai: docGia.TrangThai,
        },
    });
};

// Cập nhật hồ sơ của độc giả đang đăng nhập.
exports.updateMe = async (req, res, next) => {
    const { HoLot, Ten, NgaySinh, Phai, DiaChi, DienThoai } = req.body || {};

    // Kiểm tra kiểu dữ liệu và thông tin bắt buộc.
    const requiredTexts = [HoLot, Ten, NgaySinh, Phai, DiaChi, DienThoai];

    if (
        requiredTexts.some(
            (value) => typeof value !== "string" || !value.trim(),
        )
    ) {
        return res.status(400).json({
            message: "Vui lòng nhập đầy đủ thông tin hồ sơ",
        });
    }

    // Kiểm tra độ dài họ tên và địa chỉ.
    if (
        HoLot.trim().length > 100 ||
        Ten.trim().length > 50 ||
        DiaChi.trim().length > 500
    ) {
        return res.status(400).json({
            message: "Họ tên hoặc địa chỉ quá dài",
        });
    }

    // Điện thoại đúng 10 chữ số, bắt đầu bằng 0.
    if (!/^0[0-9]{9}$/.test(DienThoai.trim())) {
        return res.status(400).json({
            message: "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0",
        });
    }

    // Kiểm tra giới tính.
    if (!["Nam", "Nữ", "Khác"].includes(Phai.trim())) {
        return res.status(400).json({
            message: "Giới tính không hợp lệ",
        });
    }

    // Kiểm tra định dạng ngày sinh.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(NgaySinh)) {
        return res.status(400).json({
            message: "Ngày sinh phải có dạng YYYY-MM-DD",
        });
    }

    const birthDate = new Date(`${NgaySinh}T00:00:00.000Z`);

    // Kiểm tra ngày có thực sự tồn tại và không ở tương lai.
    if (
        Number.isNaN(birthDate.getTime()) ||
        birthDate.toISOString().slice(0, 10) !== NgaySinh ||
        birthDate > new Date()
    ) {
        return res.status(400).json({
            message: "Ngày sinh không hợp lệ hoặc nằm trong tương lai",
        });
    }

    try {
        const docGiaService = new DocGiaService(MongoDB.db);

        // Lấy mã từ middleware, không lấy từ dữ liệu người dùng gửi.
        const maDocGia = req.docGia.MaDocGia;

        const document = await docGiaService.updateProfile(maDocGia, {
            HoLot: HoLot.trim(),
            Ten: Ten.trim(),
            NgaySinh,
            Phai: Phai.trim(),
            DiaChi: DiaChi.trim(),
            DienThoai: DienThoai.trim(),
        });

        if (!document) {
            return res.status(404).json({
                message: "Không tìm thấy độc giả",
            });
        }

        return res.json({
            message: "Cập nhật hồ sơ thành công",
            docgia: document,
        });
    } catch (error) {
        return next(error);
    }
};

// Đổi mật khẩu của độc giả đang đăng nhập.
exports.changePassword = async (req, res, next) => {
    const { CurrentPassword, NewPassword, ConfirmPassword } = req.body || {};

    // Kiểm tra các trường bắt buộc.
    const requiredTexts = [CurrentPassword, NewPassword, ConfirmPassword];

    if (
        requiredTexts.some(
            (value) => typeof value !== "string" || !value.trim(),
        )
    ) {
        return res.status(400).json({
            message: "Vui lòng nhập đầy đủ thông tin đổi mật khẩu",
        });
    }

    // Giới hạn độ dài mật khẩu hiện tại trước khi kiểm tra bcrypt.
    if (Buffer.byteLength(CurrentPassword, "utf8") > 72) {
        return res.status(400).json({
            message: "Mật khẩu hiện tại không đúng",
        });
    }

    if (NewPassword.length < 8) {
        return res.status(400).json({
            message: "Mật khẩu mới phải có ít nhất 8 ký tự",
        });
    }

    if (Buffer.byteLength(NewPassword, "utf8") > 72) {
        return res.status(400).json({
            message: "Mật khẩu mới quá dài. Vui lòng dùng mật khẩu ngắn hơn",
        });
    }

    // Hai lần nhập mật khẩu mới phải giống nhau.
    if (NewPassword !== ConfirmPassword) {
        return res.status(400).json({
            message: "Xác nhận mật khẩu mới không khớp",
        });
    }

    // Yêu cầu chọn mật khẩu khác mật khẩu hiện tại.
    if (NewPassword === CurrentPassword) {
        return res.status(400).json({
            message: "Mật khẩu mới phải khác mật khẩu hiện tại",
        });
    }

    try {
        const docGiaService = new DocGiaService(MongoDB.db);

        // Email này lấy từ hồ sơ đã được middleware xác thực.
        // Không lấy email do người dùng gửi trong Body.
        const docGia = await docGiaService.findByEmail(req.docGia.Email);

        if (!docGia) {
            return res.status(401).json({
                message: "Tài khoản không còn tồn tại",
            });
        }

        // Kiểm tra mật khẩu hiện tại.
        const isPasswordValid = await bcrypt.compare(
            CurrentPassword,
            docGia.Password,
        );

        if (!isPasswordValid) {
            return res.status(400).json({
                message: "Mật khẩu hiện tại không đúng",
            });
        }

        // Băm và cập nhật mật khẩu mới thông qua Service.
        const updated = await docGiaService.updatePassword(
            req.docGia.MaDocGia,
            docGia.Password,
            NewPassword,
        );

        if (!updated) {
            return res.status(409).json({
                message:
                    "Thông tin tài khoản đã thay đổi. Vui lòng đăng nhập lại",
            });
        }

        // Không trả mật khẩu hoặc bản băm về phía người dùng.
        return res.json({
            message: "Đổi mật khẩu thành công",
        });
    } catch (error) {
        return next(error);
    }
};

// Đăng nhập tài khoản nhân viên.
exports.loginNhanVien = async (req, res, next) => {
    // Lấy mã nhân viên và mật khẩu từ Body.
    const { MSNV, Password } = req.body || {};

    // Kiểm tra kiểu dữ liệu và thông tin bắt buộc.
    if (
        typeof MSNV !== "string" ||
        typeof Password !== "string" ||
        !MSNV.trim() ||
        !Password.trim()
    ) {
        return res.status(400).json({
            message: "Vui lòng nhập mã nhân viên và mật khẩu",
        });
    }

    // Giới hạn độ dài dữ liệu đầu vào.
    if (MSNV.trim().length > 30 || Buffer.byteLength(Password, "utf8") > 72) {
        return res.status(400).json({
            message: "Thông tin đăng nhập không hợp lệ",
        });
    }

    // Chuẩn hóa mã nhân viên thành chữ hoa.
    const msnv = MSNV.trim().toUpperCase();

    try {
        const nhanVienService = new NhanVienService(MongoDB.db);

        // Tìm tài khoản trong collection NhanVien.
        const nhanVien = await nhanVienService.findByMSNV(msnv);

        if (!nhanVien) {
            return res.status(401).json({
                message: "Mã nhân viên hoặc mật khẩu không đúng",
            });
        }

        // Kiểm tra mật khẩu với bản băm đã lưu.
        const isPasswordValid = await bcrypt.compare(
            Password,
            nhanVien.Password,
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                message: "Mã nhân viên hoặc mật khẩu không đúng",
            });
        }

        // Chặn tài khoản không còn hoạt động.
        if (nhanVien.TrangThai !== "active") {
            return res.status(403).json({
                message: "Tài khoản nhân viên đã bị khóa",
            });
        }

        // Cấp token chứa mã nhân viên và vai trò.
        const token = jwt.sign(
            {
                MSNV: nhanVien.MSNV,
                role: "nhanvien",
            },
            config.auth.jwtSecret,
            {
                expiresIn: config.auth.jwtExpiresIn,
            },
        );

        // Trả kết quả, không gửi mật khẩu về phía người dùng.
        return res.json({
            message: "Đăng nhập nhân viên thành công",
            token,
            nhanvien: nhanVienService.toPublicProfile(nhanVien),
        });
    } catch (error) {
        return next(error);
    }
};

// Trả thông tin nhân viên đã được middleware xác thực.
exports.getMeNhanVien = (req, res) => {
    return res.json({
        nhanvien: req.nhanVien,
    });
};
