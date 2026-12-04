const ApiError = require("../api-error");

// Không gửi trường thì giữ nguyên.
// Gửi chuỗi rỗng hoặc null thì xóa thông tin của trường đó.
function normalizeStaffExtras(data, current = {}) {
    const changes = {};

    const labels = {
        NgaySinh: "Ngày sinh",
        Phai: "Giới tính",
        NgayVaoLam: "Ngày vào làm",
    };

    for (const field of Object.keys(labels)) {
        if (!Object.hasOwn(data, field) || data[field] === undefined) {
            continue;
        }

        const value = data[field];

        if (value !== null && typeof value !== "string") {
            throw new ApiError(400, `${labels[field]} phải là chuỗi hoặc null`);
        }

        changes[field] = value === null || !value.trim() ? null : value.trim();
    }

    const merged = {
        ...current,
        ...changes,
    };

    // Ngày hiện tại theo giờ Việt Nam.
    const today = new Date(Date.now() + 7 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

    for (const field of ["NgaySinh", "NgayVaoLam"]) {
        const value = merged[field];

        if (value === undefined || value === null || value === "") {
            continue;
        }

        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            throw new ApiError(400, `${labels[field]} phải có dạng YYYY-MM-DD`);
        }

        const date = new Date(`${value}T00:00:00.000Z`);

        if (
            Number.isNaN(date.getTime()) ||
            date.toISOString().slice(0, 10) !== value ||
            value > today
        ) {
            throw new ApiError(
                400,
                `${labels[field]} không hợp lệ hoặc nằm trong tương lai`,
            );
        }
    }

    if (
        merged.Phai != null &&
        merged.Phai !== "" &&
        !["Nam", "Nữ", "Khác"].includes(merged.Phai)
    ) {
        throw new ApiError(400, "Giới tính chỉ được là Nam, Nữ hoặc Khác");
    }

    if (
        merged.NgaySinh &&
        merged.NgayVaoLam &&
        merged.NgayVaoLam < merged.NgaySinh
    ) {
        throw new ApiError(400, "Ngày vào làm không được trước ngày sinh");
    }

    return changes;
}

module.exports = normalizeStaffExtras;
