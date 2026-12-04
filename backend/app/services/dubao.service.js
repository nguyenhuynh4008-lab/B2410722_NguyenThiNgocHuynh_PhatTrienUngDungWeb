const ApiError = require("../api-error");
const { trainAndEvaluate } = require("../utils/demand-knn");
const DAY = 86400000,
    WEEK = 7 * DAY,
    ZONE = 7 * 3600000;
const localDay = (date) =>
    new Date(date.getTime() + ZONE).toISOString().slice(0, 10);
const startOfDay = (date) => new Date(`${localDay(date)}T00:00:00+07:00`);
const running = new WeakMap();

async function calculate(db) {
    const now = new Date(),
        cutoff = startOfDay(now);
    const loans = db.collection("TheoDoiMuonSach");
    const invalid = await loans.countDocuments({
        NgayMuon: { $not: { $type: "date" } },
    });
    if (invalid)
        throw new ApiError(
            422,
            `Có ${invalid} lượt có NgayMuon không phải Date. Kiểm tra dữ liệu đã nhập.`,
        );
    const first = await loans.findOne(
        { NgayMuon: { $lt: cutoff } },
        { sort: { NgayMuon: 1 }, projection: { NgayMuon: 1 } },
    );
    if (!first) throw new ApiError(422, "Chưa có lịch sử mượn trước hôm nay.");
    const periodCount = Math.min(
        52,
        Math.floor((cutoff - startOfDay(first.NgayMuon)) / WEEK),
    );
    if (periodCount < 20)
        throw new ApiError(
            422,
            "Cần ít nhất 20 khoảng 7 ngày có lịch sử để đánh giá dự báo.",
        );
    const from = new Date(cutoff.getTime() - periodCount * WEEK);
    const filter = { NgayMuon: { $gte: from, $lt: cutoff } };
    const duplicates = await loans
        .aggregate([
            { $match: filter },
            { $group: { _id: "$MaTheoDoiMuon", count: { $sum: 1 } } },
            { $match: { $or: [{ _id: null }, { count: { $gt: 1 } }] } },
            { $limit: 1 },
        ])
        .toArray();
    if (duplicates.length)
        throw new ApiError(
            422,
            "Lịch sử thiếu hoặc trùng mã lượt mượn. Kiểm tra nhập dữ liệu trùng.",
        );

    const [books, totals, borrowing, repairing] = await Promise.all([
        db
            .collection("Sach")
            .find(
                {},
                { projection: { _id: 0, MaSach: 1, TenSach: 1, SoQuyen: 1 } },
            )
            .sort({ MaSach: 1 })
            .toArray(),
        loans
            .aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: {
                            MaSach: "$MaSach",
                            Ky: {
                                $floor: {
                                    $divide: [
                                        { $subtract: ["$NgayMuon", from] },
                                        WEEK,
                                    ],
                                },
                            },
                        },
                        count: { $sum: 1 },
                    },
                },
            ])
            .toArray(),
        loans
            .aggregate([
                { $match: { TrangThai: "borrowing" } },
                { $group: { _id: "$MaSach", count: { $sum: 1 } } },
            ])
            .toArray(),
        loans
            .aggregate([
                {
                    $match: {
                        TrangThai: "returned",
                        TrangThaiSuaChua: "pending",
                    },
                },
                { $group: { _id: "$MaSach", count: { $sum: 1 } } },
            ])
            .toArray(),
    ]);
    if (
        !books.length ||
        books.some(
            (b) =>
                typeof b.MaSach !== "string" ||
                !b.MaSach ||
                !Number.isSafeInteger(b.SoQuyen) ||
                b.SoQuyen < 0,
        ) ||
        new Set(books.map((b) => b.MaSach)).size !== books.length
    ) {
        throw new ApiError(
            422,
            "Danh mục sách trống hoặc có mã/số quyển không hợp lệ.",
        );
    }
    if (!totals.length)
        throw new ApiError(422, "Chưa có lượt mượn trong khoảng tổng hợp.");
    const countMap = new Map(
        totals.map((row) => [`${row._id.MaSach}|${row._id.Ky}`, row.count]),
    );
    const dataset = { DuLieu: [] };
    const history = new Map();
    for (const book of books) {
        const values = [];
        for (let i = 0; i < periodCount; i++) {
            const count = countMap.get(`${book.MaSach}|${i}`) || 0;
            values.push(count);
            dataset.DuLieu.push({
                MaSach: book.MaSach,
                TuanBatDau: localDay(new Date(from.getTime() + i * WEEK)),
                SoLuotMuon: count,
            });
        }
        history.set(book.MaSach, values);
    }
    const result = trainAndEvaluate(dataset);
    const bookMap = new Map(books.map((b) => [b.MaSach, b]));
    const borrowed = new Map(borrowing.map((r) => [r._id, r.count]));
    const repaired = new Map(repairing.map((r) => [r._id, r.count]));
    const items = result.DuBao.map((row) => {
        const book = bookMap.get(row.MaSach),
            recent = history.get(row.MaSach).slice(-4);
        return {
            MaSach: row.MaSach,
            TenSach: book.TenSach,
            SoQuyen: book.SoQuyen,
            DangMuon: borrowed.get(row.MaSach) || 0,
            DangSua: repaired.get(row.MaSach) || 0,
            LuotMuonGanNhat: recent.at(-1),
            TrungBinh4Ky: recent.reduce((a, b) => a + b, 0) / recent.length,
            LuotMuonDuKien: row.SoLuotMuonDuKien,
        };
    }).sort(
        (a, b) =>
            b.LuotMuonDuKien - a.LuotMuonDuKien ||
            a.MaSach.localeCompare(b.MaSach),
    );
    return {
        DuDoanLuc: now.toISOString(),
        DuLieuDenNgay: localDay(new Date(cutoff - DAY)),
        KhoangDuBao: {
            TuNgay: localDay(cutoff),
            DenNgay: localDay(new Date(cutoff.getTime() + 6 * DAY)),
        },
        SoKyLichSu: periodCount,
        DanhGia: {
            K: result.DanhGia.K,
            MAE_KNN: result.DanhGia.MAE_KNN,
            MAE_TrungBinh4Ky: result.DanhGia.MAE_TrungBinh4Tuan,
            MAE_KyGanNhat: result.DanhGia.MAE_TuanGanNhat,
            MAE_DuDoan0: result.DanhGia.MAE_LuonDuDoan0,
        },
        items,
    };
}

function predict(db) {
    if (!running.has(db))
        running.set(
            db,
            calculate(db).finally(() => running.delete(db)),
        );
    return running.get(db);
}
module.exports = { predict, calculate };
