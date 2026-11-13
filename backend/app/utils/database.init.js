async function initializeDatabase(db) {
    const collectionNames = [
        "DocGia",
        "Sach",
        "NhaXuatBan",
        "TheoDoiMuonSach",
        "NhanVien",
    ];

    for (const name of collectionNames) {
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
}

module.exports = initializeDatabase;
