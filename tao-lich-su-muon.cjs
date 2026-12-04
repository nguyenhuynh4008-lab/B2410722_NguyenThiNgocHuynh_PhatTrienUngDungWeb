const fs = require("node:fs");
const path = require("node:path");

/*
MỤC ĐÍCH
Tạo lịch sử mượn mô phỏng để kiểm thử website và nghiên cứu dự báo nhu cầu.
Script này tạo dữ liệu; phần học KNN và dự đoán nằm trong backend của website.

CÁCH CHẠY: node .\tao-lich-su-muon.cjs
ĐẶT FILE: cùng cấp với backend, frontend và thư mục data.

ĐẦU VÀO: Sach.json, NhaXuatBan.json, DocGia.json, NhanVien.json trong data.
ĐẦU RA: YeuCauMuonSach.json, TheoDoiMuonSach.json, NhatKyThaoTac.json.
Chạy lại sẽ ghi đè 3 file đầu ra. Các file đầu vào và MongoDB được giữ nguyên.

CÁC BƯỚC
1. Đọc và kiểm tra dữ liệu gốc.
2. Thiết lập khoảng thời gian và chuỗi ngẫu nhiên có seed cố định.
3. Tạo nhật ký khởi tạo mẫu cho nhân viên, nhà xuất bản, sách và độc giả.
4. Đi qua từng ngày; chọn độc giả còn đủ điều kiện và sách còn quyển.
5. Tạo yêu cầu, kết quả xử lý và lượt mượn/trả tương ứng.
6. Thêm hai yêu cầu đang chờ để thử duyệt, rồi xuất đúng 3 JSON.

Mỗi nhóm sách có mức quan tâm khác nhau để quản lý cân nhắc bổ sung sách.
Kết quả mô hình vẫn phải được đánh giá trên tập kiểm tra riêng.
*/

const DAY = 86400000;
const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const ZONE = 7 * HOUR;
const WEEKS = 52;
const SEED = 20261126;
const SNAPSHOT = new Date("2026-11-26T07:00:00.000Z"); // 14:00 ngày 26/11/2026 ở Việt Nam.
const MAX_LOANS_PER_READER = 3;
const LOAN_DAYS = 14;
const PICKUP_DAYS = 2;
const DEMO_READERS = 2;
const DEMO_PAUSE_DAYS = 21;

// Các ngưỡng cộng dồn: hủy 7%, từ chối 5%, không đến nhận 5%, còn lại nhận sách.
const CANCEL_THRESHOLD = 0.07;
const REJECT_THRESHOLD = 0.12;
const NO_PICKUP_THRESHOLD = 0.17;
const LATE_RATE = 0.06;
const DAMAGED_RATE = 0.02;

// Mã gồm tiền tố và số thứ tự, giúp liên kết yêu cầu với lượt mượn.
function id(prefix, n) {
    return `${prefix}-66660000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

// Bộ sinh giả ngẫu nhiên LCG. Cùng seed, đầu vào và mốc ngày sẽ cho cùng kết quả.
// Math.imul nhân số nguyên 32 bit; >>> 0 giữ kết quả trong miền không âm 32 bit.
function createRandom(seed) {
    let state = seed;
    return function random() {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296; // Giá trị từ 0 đến nhỏ hơn 1.
    };
}

// Sách đã sắp theo mã: chỉ số 0 là S001, chỉ số 49 là S050.
// Trọng số càng lớn thì xác suất được chọn càng cao trong số sách còn sẵn.
function demandWeight(bookIndex, week) {
    const progress = Math.min(1, week / WEEKS);
    if (bookIndex < 5) return 0.6 + 7 * progress ** 2; // S001–S005: tăng dần.
    if (bookIndex < 10) return 3.5; // S006–S010: thường được quan tâm.
    if (bookIndex < 25) return 0.65; // S011–S025: ổn định.
    if (bookIndex < 40) return 0.12; // S026–S040: ít được quan tâm.
    if (bookIndex < 45) return 0.2 + 3 * (1 - progress); // S041–S045: giảm dần.
    return 0.8 + 0.6 * Math.sin(week / 3 + bookIndex); // S046–S050: dao động.
}

// Chia tổng trọng số thành các đoạn, rồi bốc một điểm trong tổng đó.
// Ví dụ trọng số 3 và 1 cho xác suất tương ứng 3/4 và 1/4.
function pickWeighted(values, weights, random) {
    let draw = random() * weights.reduce((sum, weight) => sum + weight, 0);
    for (let i = 0; i < values.length; i++) {
        draw -= weights[i];
        if (draw <= 0) return values[i];
    }
    return values[values.length - 1];
}

// JSON thông thường biến Date thành chuỗi. {$date: ...} giúp Compass nhập lại kiểu Date.
function serialize(value) {
    if (value instanceof Date) return { $date: value.toISOString() };
    if (Array.isArray(value)) return value.map(serialize);

    if (value && typeof value === "object") {
        return Object.fromEntries(
            Object.entries(value).map(([key, item]) => [key, serialize(item)]),
        );
    }

    return value;
}

function buildData(input, now, settlement) {
    // Bước 1: chỉ dùng tài khoản đang hoạt động và kiểm tra các mã không trùng.
    const books = [...input.Sach].sort((a, b) =>
        a.MaSach.localeCompare(b.MaSach),
    );
    const readers = input.DocGia.filter((r) => r.TrangThai === "active");
    const staff = input.NhanVien.filter((s) => s.TrangThai === "active");
    const manager = staff.find((s) => s.ChucVu === "Quản lý");

    if (!books.length || !readers.length || !staff.length || !manager) {
        throw new Error(
            "Cần có sách, độc giả hoạt động và một quản lý hoạt động.",
        );
    }

    for (const [rows, key] of [
        [books, "MaSach"],
        [readers, "MaDocGia"],
        [staff, "MSNV"],
    ]) {
        if (
            rows.some((r) => typeof r[key] !== "string" || !r[key]) ||
            new Set(rows.map((r) => r[key])).size !== rows.length
        ) {
            throw new Error(`Thiếu hoặc trùng ${key}.`);
        }
    }

    if (
        books.some(
            (b) =>
                !Number.isSafeInteger(b.SoQuyen) ||
                b.SoQuyen < 1 ||
                !Number.isSafeInteger(b.DonGia) ||
                b.DonGia < 0,
        )
    ) {
        throw new Error("Số quyển và đơn giá sách phải là số nguyên hợp lệ.");
    }

    // Bước 2: bắt đầu từ thứ Hai của 52 tuần trước và chạy đến mốc đã chọn.
    // Cộng 7 giờ để lấy ngày theo Việt Nam, rồi chuyển thời điểm về UTC để lưu.
    const shifted = new Date(now.getTime() + ZONE);
    const today =
        Date.UTC(
            shifted.getUTCFullYear(),
            shifted.getUTCMonth(),
            shifted.getUTCDate(),
        ) - ZONE;

    const monday = today - ((shifted.getUTCDay() + 6) % 7) * DAY;
    const start = monday - WEEKS * 7 * DAY;

    const at = (time) => new Date(time);
    const yearAt = (time) => new Date(time + ZONE).getUTCFullYear();
    const dayText = (time) => new Date(time + ZONE).toISOString().slice(0, 10);

    // Chỉ chọn nhân viên đã vào làm tại thời điểm lịch sử được tạo.
    const actorsAt = (time) =>
        staff.filter((s) => !s.NgayVaoLam || s.NgayVaoLam <= dayText(time));

    if (!actorsAt(start - 4 * DAY).some((s) => s.MSNV === manager.MSNV)) {
        throw new Error(
            "Ngày vào làm của quản lý phải trước thời gian lịch sử mẫu.",
        );
    }

    const random = createRandom(SEED);
    const pick = (values) => values[Math.floor(random() * values.length)];

    const requests = [];
    const loans = [];
    const logs = [];
    // Lịch tạm trong bộ nhớ để kiểm tra lúc nào sách/độc giả còn bận.
    // states không được xuất thành file hay collection.
    const states = [];

    // Nhật ký mẫu không chứa mật khẩu hoặc token.
    function logCreate(module, document, key, name, actor, time, fields) {
        logs.push({
            MaNhatKy: id("NK", logs.length + 1),
            ThoiGian: at(time),
            ThoiGianHoanTat: at(time + 100),
            NguoiThucHien: {
                MSNV: actor.MSNV,
                HoTenNV: actor.HoTenNV,
                ChucVu: actor.ChucVu,
            },
            ChucNang: module,
            HanhDong: "create",
            MaDoiTuong: document[key],
            TenDoiTuong: `[Mô phỏng] ${name}`,
            TrangThai: "success",
            ThayDoi: fields
                .filter((field) => document[field] != null)
                .map((field) => ({
                    Truong: field,
                    Truoc: null,
                    Sau: document[field],
                })),
        });
    }

    // Bước 3: nhật ký khởi tạo mô phỏng, ghi rõ người thực hiện và thông tin đã thêm.
    const publisherActors = actorsAt(start - 2 * DAY);
    const bookActors = actorsAt(start - DAY);

    staff
        .filter((s) => s.MSNV !== manager.MSNV)
        .forEach((s, i) => {
            const hired = s.NgayVaoLam
                ? new Date(s.NgayVaoLam + "T00:00:00+07:00").getTime()
                : start - 3 * DAY;

            logCreate(
                "nhanvien",
                s,
                "MSNV",
                s.HoTenNV,
                manager,
                Math.max(start - 3 * DAY + i * MINUTE, hired),
                [
                    "MSNV",
                    "HoTenNV",
                    "NgaySinh",
                    "Phai",
                    "NgayVaoLam",
                    "ChucVu",
                    "DiaChi",
                    "SoDienThoai",
                    "TrangThai",
                ],
            );
        });

    input.NhaXuatBan.forEach((p, i) => {
        logCreate(
            "nhaxuatban",
            p,
            "MaNXB",
            p.TenNXB,
            publisherActors[i % publisherActors.length],
            start - 2 * DAY + i * MINUTE,
            ["MaNXB", "TenNXB", "DiaChi"],
        );
    });

    books.forEach((b, i) => {
        logCreate(
            "sach",
            b,
            "MaSach",
            b.TenSach,
            bookActors[i % bookActors.length],
            start - DAY + i * MINUTE,
            [
                "MaSach",
                "TenSach",
                "DonGia",
                "SoQuyen",
                "NamXuatBan",
                "MaNXB",
                "TacGia",
                "AnhBia",
                "MoTa",
            ],
        );
    });

    readers.forEach((reader, index) => {
        logCreate(
            "docgia",
            reader,
            "MaDocGia",
            reader.HoLot + " " + reader.Ten,
            bookActors[index % bookActors.length],
            start - DAY + HOUR + index * MINUTE,
            [
                "MaDocGia",
                "HoLot",
                "Ten",
                "Email",
                "NgaySinh",
                "Phai",
                "DiaChi",
                "DienThoai",
                "TrangThai",
            ],
        );
    });

    // Bước 4: tạo các lần thử gửi yêu cầu theo thứ tự thời gian.
    for (let day = start; day <= today; day += DAY) {
        const week = Math.floor((day - start) / (7 * DAY));
        const weekday = new Date(day + ZONE).getUTCDay();
        const seasonal = 1 + 0.3 * Math.sin((2 * Math.PI * week) / 13);

        // Số lần thử thay đổi theo ngày và chu kỳ 13 tuần; Chủ nhật không tạo.
        // Không phải lần thử nào cũng thành yêu cầu: còn kiểm tra độc giả và tồn sách.
        const attempts =
            weekday === 0
                ? 0
                : Math.max(1, Math.round((7 + random() * 6) * seasonal));

        for (let slot = 0; slot < attempts; slot++) {
            const time =
                day +
                9 * HOUR +
                slot * ((7 * HOUR) / attempts) +
                Math.floor(random() * 10) * MINUTE;

            if (time > now.getTime()) continue;

            const busy = states.filter((s) => s.from <= time && s.until > time);

            const eligible = readers.filter(
                (r) =>
                    // Chừa hai độc giả đầu cho buổi demo: ngừng tạo lịch sử mới ở 21 ngày cuối.
                    !(
                        readers.indexOf(r) < DEMO_READERS &&
                        time >= today - DEMO_PAUSE_DAYS * DAY
                    ) &&
                    busy.filter((s) => s.reader === r.MaDocGia).length <
                        MAX_LOANS_PER_READER &&
                    !states.some(
                        (s) =>
                            s.reader === r.MaDocGia &&
                            ((s.due && s.due <= time && s.returnAt > time) ||
                                (s.returnAt <= time && s.paidAt > time)),
                    ),
            );

            if (!eligible.length || !actorsAt(time).length) continue;

            const reader = pick(eligible);

            // Chỉ chọn sách còn quyển, đã xuất bản và độc giả chưa mượn/giữ cùng đầu sách.
            const choices = books
                .map((book, index) => ({ book, index }))
                .filter(({ book }) => {
                    const used = busy.filter(
                        (s) => s.book === book.MaSach,
                    ).length;

                    return (
                        used < book.SoQuyen &&
                        (!book.NamXuatBan || book.NamXuatBan <= yearAt(time)) &&
                        !busy.some(
                            (s) =>
                                s.book === book.MaSach &&
                                s.reader === reader.MaDocGia,
                        )
                    );
                });

            if (!choices.length) continue;

            const weights = choices.map(({ index }) =>
                demandWeight(index, week),
            );
            const book = pickWeighted(choices, weights, random).book;
            const staffActor = pick(actorsAt(time));

            // Bước 5: các khoảng chờ ngắn này chỉ dùng để minh họa luồng xử lý.
            const decision = time + MINUTE;
            const pickup = time + 3 * MINUTE;
            const deadline = decision + PICKUP_DAYS * DAY;

            const req = {
                MaYeuCau: id("YC", requests.length + 1),
                MaDocGia: reader.MaDocGia,
                MaSach: book.MaSach,
                TenSach: book.TenSach,
                NgayTao: at(time),
                TrangThai: "pending",
                ConHieuLuc: true,
            };

            requests.push(req);

            const outcome = random();

            // Độc giả hủy.
            if (outcome < CANCEL_THRESHOLD) {
                const end = time + 20 * MINUTE;

                if (end <= now) {
                    Object.assign(req, {
                        TrangThai: "cancelled",
                        ConHieuLuc: false,
                        NgayHuy: at(end),
                    });
                }

                states.push({
                    book: book.MaSach,
                    reader: reader.MaDocGia,
                    from: time,
                    until: end,
                });

                continue;
            }

            if (decision <= now) {
                Object.assign(req, {
                    NgayXuLy: at(decision),
                    MSNVXuLy: staffActor.MSNV,
                });
            }

            // Nhân viên từ chối.
            if (outcome < REJECT_THRESHOLD) {
                if (decision <= now) {
                    Object.assign(req, {
                        TrangThai: "rejected",
                        ConHieuLuc: false,
                        HanNhan: null,
                        LyDo: "Độc giả gửi nhầm đầu sách, đề nghị từ chối yêu cầu.",
                    });
                }

                states.push({
                    book: book.MaSach,
                    reader: reader.MaDocGia,
                    from: time,
                    until: decision,
                });

                continue;
            }

            // Được duyệt nhưng không đến nhận.
            if (outcome < NO_PICKUP_THRESHOLD || pickup > now) {
                if (decision <= now) {
                    Object.assign(req, {
                        TrangThai: deadline < now ? "expired" : "approved",
                        ConHieuLuc: deadline >= now,
                        HanNhan: at(deadline),
                    });
                }

                states.push({
                    book: book.MaSach,
                    reader: reader.MaDocGia,
                    from: time,
                    until: deadline,
                });

                continue;
            }

            // Đã giao sách.
            Object.assign(req, {
                TrangThai: "collected",
                ConHieuLuc: false,
                HanNhan: at(deadline),
                NgayNhan: at(pickup),
                MSNVGiao: staffActor.MSNV,
            });

            const due = pickup + LOAN_DAYS * DAY;
            const late = random() < LATE_RATE;

            // Trả bình thường sau 2–8 ngày; nhánh quá hạn trả sau 15–19 ngày.
            const end =
                pickup +
                (late
                    ? 15 + Math.floor(random() * 5)
                    : 2 + Math.floor(random() * 7)) *
                    DAY;

            const damaged = random() < DAMAGED_RATE;
            const payAt = end + HOUR;
            const repairAt = damaged ? end + 2 * DAY : end;

            const loan = {
                MaTheoDoiMuon: id("MUON", loans.length + 1),
                MaYeuCau: req.MaYeuCau,
                MaDocGia: reader.MaDocGia,
                MaSach: book.MaSach,
                TenSach: book.TenSach,
                DonGiaKhiMuon: book.DonGia,
                NgayMuon: at(pickup),
                HanTra: at(due),
                NgayTra: null,
                TrangThai: "borrowing",
                MSNVGiao: staffActor.MSNV,
                SoLanGiaHan: 0,
            };

            // Dùng đúng hàm tính phạt/bồi thường của backend hiện tại.
            const settlementData = settlement.buildSettlement({
                TinhTrangSach: damaged ? "damaged" : "normal",
                SoNgayQuaHan: Math.max(0, Math.ceil((end - due) / DAY)),
                DonGiaTinhBoiThuong: book.DonGia,
                NgungChoMuon: damaged,
                GhiChuXuLy: damaged
                    ? "Dữ liệu mô phỏng: sách rách gáy, cần đóng lại."
                    : "",
            });

            // Chỉ ghi nhận việc trả/thanh toán/sửa đã xảy ra trước mốc dữ liệu.
            // Lượt có ngày trả dự kiến sau mốc vẫn được lưu là đang mượn, NgayTra = null.
            if (end <= now) {
                Object.assign(loan, settlementData, {
                    TrangThai: "returned",
                    NgayTra: at(end),
                    NgayXuLy: at(end),
                    MSNVNhanTra: staffActor.MSNV,
                    MSNVXuLy: staffActor.MSNV,
                    NguonDonGia: "loan",
                    NgayThanhToan: null,
                    MSNVThuTien: null,
                    TrangThaiSuaChua: damaged ? "pending" : "not_required",
                });

                if (loan.TongTien > 0 && payAt <= now) {
                    Object.assign(loan, {
                        TrangThaiThanhToan: "paid",
                        NgayThanhToan: at(payAt),
                        MSNVThuTien: staffActor.MSNV,
                    });
                }

                if (damaged && repairAt <= now) {
                    Object.assign(loan, {
                        TrangThaiSuaChua: "completed",
                        NgungChoMuon: false,
                        NgaySuaXong: at(repairAt),
                        MSNVSuaXong: staffActor.MSNV,
                    });
                }
            }

            loans.push(loan);

            states.push({
                book: book.MaSach,
                reader: reader.MaDocGia,
                from: time,
                until: Math.max(
                    repairAt,
                    settlementData.TongTien > 0 ? payAt : end,
                ),
                due,
                returnAt: end,
                paidAt: settlementData.TongTien > 0 ? payAt : end,
            });
        }
    }

    // Bước 6: thêm tối đa hai yêu cầu pending cho hai độc giả dùng thử trên web.
    const pendingTime = now.getTime() - 5 * MINUTE;
    const activeNow = states.filter(
        (s) => s.from <= pendingTime && s.until > pendingTime,
    );

    let addedPending = 0;

    for (const reader of readers.slice(0, DEMO_READERS)) {
        if (addedPending >= DEMO_READERS) break;

        if (
            activeNow.filter((s) => s.reader === reader.MaDocGia).length >=
            MAX_LOANS_PER_READER
        )
            continue;

        if (
            states.some(
                (s) =>
                    s.reader === reader.MaDocGia &&
                    ((s.due &&
                        s.due <= pendingTime &&
                        s.returnAt > pendingTime) ||
                        (s.returnAt <= pendingTime && s.paidAt > pendingTime)),
            )
        )
            continue;

        // Tìm từ S011 trở đi để các yêu cầu demo có thể dùng nhóm sách còn nhiều quyển.
        const book = books
            .slice(10)
            .find(
                (b) =>
                    activeNow.filter((s) => s.book === b.MaSach).length <
                        b.SoQuyen &&
                    !activeNow.some(
                        (s) =>
                            s.book === b.MaSach && s.reader === reader.MaDocGia,
                    ) &&
                    !requests.some(
                        (r) =>
                            r.MaSach === b.MaSach &&
                            r.MaDocGia === reader.MaDocGia &&
                            r.ConHieuLuc,
                    ),
            );

        if (!book) continue;

        requests.push({
            MaYeuCau: id("YC", requests.length + 1),
            MaDocGia: reader.MaDocGia,
            MaSach: book.MaSach,
            TenSach: book.TenSach,
            NgayTao: at(pendingTime),
            TrangThai: "pending",
            ConHieuLuc: true,
        });

        addedPending++;
    }

    return {
        YeuCauMuonSach: requests,
        TheoDoiMuonSach: loans,
        NhatKyThaoTac: logs,
    };
}

const INPUTS = ["Sach", "NhaXuatBan", "DocGia", "NhanVien"];
const OUTPUTS = ["YeuCauMuonSach", "TheoDoiMuonSach", "NhatKyThaoTac"];

function main() {
    // Mặc định đọc/ghi trong data cạnh script; có thể truyền đường dẫn data ở tham số đầu.
    const dataDir = path.resolve(__dirname, process.argv[2] || "data");
    const input = {};
    for (const name of INPUTS) {
        const content = fs.readFileSync(
            path.join(dataDir, name + ".json"),
            "utf8",
        );
        input[name] = JSON.parse(content.replace(/^\uFEFF/, ""));
        if (!Array.isArray(input[name])) {
            throw new Error(name + ".json phải chứa một mảng dữ liệu.");
        }
    }

    const books = [...input.Sach].sort((a, b) =>
        String(a.MaSach).localeCompare(String(b.MaSach)),
    );
    if (
        books.length !== 50 ||
        books.some(
            (book, index) =>
                book.MaSach !== "S" + String(index + 1).padStart(3, "0"),
        )
    ) {
        throw new Error(
            "Script này dùng cho bộ 50 sách S001–S050 đã chuẩn bị.",
        );
    }

    const publishers = new Set(input.NhaXuatBan.map((row) => row.MaNXB));
    if (
        publishers.size !== input.NhaXuatBan.length ||
        books.some((book) => !publishers.has(book.MaNXB))
    ) {
        throw new Error(
            "Mã nhà xuất bản trùng hoặc sách tham chiếu nhà xuất bản không tồn tại.",
        );
    }

    // Dùng chung cách tính phạt/bồi thường với website để dữ liệu mẫu không lệch quy định.
    const settlement = require("./backend/app/utils/loan-settlement");
    const result = buildData(input, SNAPSHOT, settlement);
    // Tính và chuyển sang JSON xong hết rồi mới bắt đầu ghi file.
    const files = OUTPUTS.map((name) => ({
        name,
        content: JSON.stringify(serialize(result[name]), null, 2),
    }));
    for (const file of files) {
        fs.writeFileSync(
            path.join(dataDir, file.name + ".json"),
            file.content,
            "utf8",
        );
    }
    console.table(
        Object.fromEntries(OUTPUTS.map((name) => [name, result[name].length])),
    );
    console.log("Mốc dữ liệu: 26/11/2026 14:00 giờ Việt Nam.");
    console.log(
        "Đã tạo 3 JSON lịch sử trong " + dataDir + ". Chưa nhập vào MongoDB.",
    );
}

// Export để kiểm tra riêng các hàm; chỉ ghi file khi chạy trực tiếp script bằng Node.
module.exports = { buildData, serialize, SNAPSHOT, main };
if (require.main === module) {
    try {
        main();
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
