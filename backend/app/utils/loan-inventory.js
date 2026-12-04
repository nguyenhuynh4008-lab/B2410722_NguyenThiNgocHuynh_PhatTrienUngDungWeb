const ApiError = require("../api-error");

// Gọi bên trong runInventoryTask.
async function finishPendingSettlement(db, loan) {
    const plan = loan.XuLyDangGhi;
    const books = db.collection("Sach");
    const loans = db.collection("TheoDoiMuonSach");

    if (!plan || !(plan.NgayXuLy instanceof Date)) {
        throw new ApiError(409, "Dữ liệu xử lý đang ghi không hợp lệ");
    }

    if (["unusable", "lost"].includes(plan.TinhTrangSach)) {
        // Giảm số quyển và ghi dấu trong cùng một cập nhật.
        const result = await books.updateOne(
            {
                MaSach: loan.MaSach,
                SoQuyen: { $gte: 1 },
                LuotDaGiamSoQuyen: {
                    $ne: loan.MaTheoDoiMuon,
                },
            },
            {
                $inc: { SoQuyen: -1 },
                $addToSet: {
                    LuotDaGiamSoQuyen: loan.MaTheoDoiMuon,
                },
            },
        );

        if (result.modifiedCount === 0) {
            const book = await books.findOne({
                MaSach: loan.MaSach,
            });

            if (!book?.LuotDaGiamSoQuyen?.includes(loan.MaTheoDoiMuon)) {
                throw new ApiError(
                    409,
                    "Chưa cập nhật được số quyển. Kiểm tra sách rồi thực hiện lại xử lý",
                );
            }
        }
    }

    const document = await loans.findOneAndUpdate(
        {
            _id: loan._id,
            TrangThai: "borrowing",
            TrangThaiXuLy: "pending",
            "XuLyDangGhi.NgayXuLy": plan.NgayXuLy,
        },
        {
            $set: plan,
            $unset: { XuLyDangGhi: "" },
        },
        {
            returnDocument: "after",
            includeResultMetadata: false,
        },
    );

    if (!document) {
        throw new ApiError(409, "Lượt mượn đã thay đổi. Vui lòng tải lại");
    }

    return document;
}

// Tiếp tục thao tác trước đó nếu backend bị gián đoạn.
async function recoverPendingSettlements(db, maSach) {
    const documents = await db
        .collection("TheoDoiMuonSach")
        .find({
            MaSach: maSach,
            TrangThai: "borrowing",
            TrangThaiXuLy: "pending",
            XuLyDangGhi: { $exists: true },
        })
        .toArray();

    for (const document of documents) {
        await finishPendingSettlement(db, document);
    }
}

// Sách đang sửa chưa được cho mượn tiếp.
async function countRepairing(db, maSach) {
    return await db.collection("TheoDoiMuonSach").countDocuments({
        MaSach: maSach,
        TrangThai: "returned",
        TrangThaiSuaChua: "pending",
    });
}

module.exports = {
    finishPendingSettlement,
    recoverPendingSettlements,
    countRepairing,
};
