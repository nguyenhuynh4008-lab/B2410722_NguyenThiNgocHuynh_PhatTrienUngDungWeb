const DAY_MS = 24 * 60 * 60 * 1000;

// Mỗi 24 giờ tính một ngày.
// Phần thời gian lẻ được làm tròn lên.
function calculateOverdueDays(hanTra, at = new Date()) {
    if (
        !(hanTra instanceof Date) ||
        Number.isNaN(hanTra.getTime()) ||
        !(at instanceof Date) ||
        Number.isNaN(at.getTime())
    ) {
        return 0;
    }

    const lateMilliseconds = at.getTime() - hanTra.getTime();

    return Math.max(0, Math.ceil(lateMilliseconds / DAY_MS));
}

module.exports = calculateOverdueDays;
