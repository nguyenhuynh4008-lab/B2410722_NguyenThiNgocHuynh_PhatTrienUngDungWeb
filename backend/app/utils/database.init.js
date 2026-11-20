async function initializeDatabase(db) {
    const collectionNames = [
        "DocGia",
        "Sach",
        "NhaXuatBan",
        "TheoDoiMuonSach",
        "NhanVien",
        "YeuCauMuonSach",
    ];

    for (const name of collectionNames) {
        // db.listCollections({ name }): Lấy danh sách collection có tên khớp với name.
        // .hasNext(): Kiểm tra có collection phù hợp hay không.
        const exists = await db.listCollections({ name }).hasNext();

        if (!exists) {
            await db.createCollection(name);
            console.log(`Đã tạo collection: ${name}`);
        }
    }

    // Không cho phép trùng mã quản lý.
    await db
        .collection("DocGia")
        .createIndex({ MaDocGia: 1 }, { unique: true });

    await db.collection("Sach").createIndex({ MaSach: 1 }, { unique: true });

    await db
        .collection("NhaXuatBan")
        .createIndex({ MaNXB: 1 }, { unique: true });

    await db.collection("NhanVien").createIndex({ MSNV: 1 }, { unique: true });

    // Một độc giả có thể mượn lại cùng sách ở thời điểm khác.
    await db
        .collection("TheoDoiMuonSach")
        .createIndex({ MaDocGia: 1, MaSach: 1, NgayMuon: 1 }, { unique: true });
    // Ngăn hai tài khoản sử dụng cùng email.
    await db.collection("DocGia").createIndex(
        // tạo chỉ mục trên trường Email.
        // 1: Chỉ mục theo thứ tự tăng dần
        { Email: 1 },
        {
            // giá trị của trường Email phải duy nhất đối với những document thuộc phạm vi của Index.
            unique: true,

            // Chỉ áp dụng cho hồ sơ có Email dạng chuỗi.
            partialFilterExpression: {
                Email: { $type: "string" },
            },
        },
    );

    // Mỗi độc giả chỉ có một yêu cầu còn hiệu lực cho cùng sách.
    await db.collection("YeuCauMuonSach").createIndex(
        {
            MaDocGia: 1,
            MaSach: 1,
        },
        {
            unique: true,
            // partialFilterExpression: Tạo điều kiện lọc để Index chỉ áp dụng cho những document thỏa mãn điều kiện.
            partialFilterExpression: {
                // ConHieuLuc: true dùng cho yêu cầu đang chờ hoặc đã duyệt chờ nhận. Khi yêu cầu bị hủy, từ chối, hết hạn hoặc đã nhận sách, sẽ chuyển thành false.
                ConHieuLuc: true,
            },
        },
    );

    // Mã yêu cầu phải duy nhất.
    await db
        .collection("YeuCauMuonSach")
        .createIndex({ MaYeuCau: 1 }, { unique: true });

    // Mỗi yêu cầu chỉ được tạo thành một lượt mượn.
    await db.collection("TheoDoiMuonSach").createIndex(
        { MaYeuCau: 1 },
        {
            unique: true,

            // Cho phép giữ dữ liệu cũ nếu chưa có MaYeuCau.
            partialFilterExpression: {
                MaYeuCau: { $type: "string" },
            },
        },
    );
}

module.exports = initializeDatabase;
