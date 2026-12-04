const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function features(values) {
    if (!Array.isArray(values) || values.length < 4) {
        throw new Error("Cần ít nhất 4 tuần liên tiếp để tạo đặc trưng");
    }
    const recent = values.slice(-4);
    if (recent.some((n) => !Number.isFinite(n) || n < 0)) {
        throw new Error("Số lượt mượn phải là số không âm");
    }
    return [
        recent[3],
        recent.reduce((a, b) => a + b, 0) / 4,
        recent[3] - recent[2],
    ];
}

function buildSamples(dataset) {
    if (!Array.isArray(dataset?.DuLieu)) {
        throw new Error("Dữ liệu lịch sử phải là một mảng");
    }
    const groups = new Map();
    const seen = new Set();
    for (const row of dataset.DuLieu) {
        const day = new Date(`${row.TuanBatDau}T00:00:00.000Z`);
        if (
            typeof row.MaSach !== "string" ||
            !row.MaSach.trim() ||
            !/^\d{4}-\d{2}-\d{2}$/.test(row.TuanBatDau) ||
            Number.isNaN(day.getTime()) ||
            day.toISOString().slice(0, 10) !== row.TuanBatDau ||
            !Number.isSafeInteger(row.SoLuotMuon) ||
            row.SoLuotMuon < 0
        ) {
            throw new Error("Dòng dữ liệu tuần không hợp lệ");
        }
        const key = `${row.MaSach}|${row.TuanBatDau}`;
        if (seen.has(key)) throw new Error("Trùng đầu sách và tuần dữ liệu");
        seen.add(key);
        if (!groups.has(row.MaSach)) groups.set(row.MaSach, []);
        groups.get(row.MaSach).push(row);
    }
    const samples = [];
    for (const [code, rows] of groups) {
        rows.sort((a, b) => a.TuanBatDau.localeCompare(b.TuanBatDau));
        for (let i = 1; i < rows.length; i++) {
            if (
                Date.parse(rows[i].TuanBatDau) -
                    Date.parse(rows[i - 1].TuanBatDau) !==
                WEEK_MS
            ) {
                throw new Error(
                    `Dữ liệu ${code} thiếu tuần; không tự xem tuần thiếu là 0 lượt`,
                );
            }
        }
        for (let i = 4; i < rows.length; i++) {
            samples.push({
                MaSach: code,
                TuanDuDoan: rows[i].TuanBatDau,
                x: features(rows.slice(i - 4, i).map((r) => r.SoLuotMuon)),
                y: rows[i].SoLuotMuon,
            });
        }
    }
    return { samples, groups };
}

function fit(samples, k) {
    if (!Number.isSafeInteger(k) || k < 1 || samples.length < k) {
        throw new Error(
            "K phải là số nguyên dương và không vượt số mẫu huấn luyện",
        );
    }
    const mean = [0, 1, 2].map(
        (j) => samples.reduce((sum, row) => sum + row.x[j], 0) / samples.length,
    );
    const std = mean.map(
        (m, j) =>
            Math.sqrt(
                samples.reduce((sum, row) => sum + (row.x[j] - m) ** 2, 0) /
                    samples.length,
            ) || 1,
    );
    return {
        k,
        mean,
        std,
        rows: samples.map((row) => ({
            ...row,
            x: row.x.map((v, j) => (v - mean[j]) / std[j]),
        })),
    };
}

function predict(model, input) {
    if (
        !Array.isArray(input) ||
        input.length !== 3 ||
        input.some((n) => !Number.isFinite(n))
    ) {
        throw new Error("Đầu vào dự báo cần ba đặc trưng số hợp lệ");
    }
    const x = input.map((v, j) => (v - model.mean[j]) / model.std[j]);
    const distances = model.rows
        .map((row, index) => ({
            row,
            index,
            distance: Math.sqrt(
                row.x.reduce((sum, value, j) => sum + (value - x[j]) ** 2, 0),
            ),
        }))
        .sort((a, b) => a.distance - b.distance || a.index - b.index);
    // Mẫu trùng hoàn toàn được lấy trung bình để tránh phụ thuộc thứ tự dữ liệu.
    const exact = distances.filter((item) => item.distance < 1e-10);
    const nearest = exact.length ? exact : distances.slice(0, model.k);
    return nearest.reduce((sum, item) => sum + item.row.y, 0) / nearest.length;
}

function mae(model, samples) {
    return (
        samples.reduce(
            (sum, row) => sum + Math.abs(predict(model, row.x) - row.y),
            0,
        ) / samples.length
    );
}

function trainAndEvaluate(dataset) {
    const { samples, groups } = buildSamples(dataset);
    const weeks = [...new Set(samples.map((s) => s.TuanDuDoan))].sort();
    if (weeks.length < 15)
        throw new Error("Cần thêm lịch sử để tách tập theo thời gian");
    const testStart = weeks.length - 5;
    const validationStart = testStart - 5;
    const train = samples.filter((s) => s.TuanDuDoan < weeks[validationStart]);
    const validation = samples.filter(
        (s) =>
            s.TuanDuDoan >= weeks[validationStart] &&
            s.TuanDuDoan < weeks[testStart],
    );
    const test = samples.filter((s) => s.TuanDuDoan >= weeks[testStart]);
    const candidates = [3, 5, 7, 9]
        .filter((k) => k <= train.length)
        .map((k) => ({ k, mae: mae(fit(train, k), validation) }))
        .sort((a, b) => a.mae - b.mae || a.k - b.k);
    const selected = candidates[0];
    if (!selected) throw new Error("Không đủ mẫu huấn luyện");
    const trainValidation = [...train, ...validation];
    const evaluationModel = fit(trainValidation, selected.k);
    const baseline = (index) =>
        test.reduce((sum, row) => sum + Math.abs(row.x[index] - row.y), 0) /
        test.length;
    const result = {
        PhienBan: 2,
        ThuatToan:
            "KNN hồi quy; khoảng cách Euclid; trung bình các láng giềng; lấy toàn bộ mẫu trùng đặc trưng nếu có",
        ThuTuDacTrung: [
            "Tuần gần nhất",
            "Trung bình 4 tuần",
            "Tăng giảm so với tuần trước",
        ],
        DanhGia: {
            K: selected.k,
            MAE_KNN: mae(evaluationModel, test),
            MAE_TrungBinh4Tuan: baseline(1),
            MAE_TuanGanNhat: baseline(0),
            MAE_LuonDuDoan0:
                test.reduce((sum, row) => sum + row.y, 0) / test.length,
            SoMauHuanLuyenBanDau: train.length,
            SoMauXacThuc: validation.length,
            SoMauKiemTra: test.length,
            DenTuanHuanLuyenBanDau: weeks[validationStart - 1],
            TuTuanXacThuc: weeks[validationStart],
            DenTuanXacThuc: weeks[testStart - 1],
            TuTuanKiemTra: weeks[testStart],
            DenTuanKiemTra: weeks.at(-1),
            KetQuaChonK: candidates,
        },
        // Mô hình dùng dự báo mới được fit lại sau khi đã đánh giá xong.
        MoHinh: fit(samples, selected.k),
        DuBao: [],
    };
    for (const [code, rows] of groups) {
        if (rows.length < 4) continue;
        const last = rows.at(-1);
        const forecastWeek = new Date(Date.parse(last.TuanBatDau) + WEEK_MS)
            .toISOString()
            .slice(0, 10);
        result.DuBao.push({
            MaSach: code,
            TuanChot: last.TuanBatDau,
            TuanDuBao: forecastWeek,
            SoLuotMuonDuKien: predict(
                result.MoHinh,
                features(rows.map((r) => r.SoLuotMuon)),
            ),
        });
    }
    return result;
}

module.exports = { features, buildSamples, fit, predict, trainAndEvaluate };
