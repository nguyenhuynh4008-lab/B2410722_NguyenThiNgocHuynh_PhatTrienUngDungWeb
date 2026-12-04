// Nạp riêng hàm randomUUID từ module crypto có sẵn trong Node.js, không cần cài thư viện.
const { randomUUID } = require("node:crypto");
const ApiError = require("../api-error");
const runInventoryTask = require("../utils/inventory-queue");
const assertCanBorrow = require("../utils/borrow-eligibility");
const {
    recoverPendingSettlements,
    countRepairing,
} = require("../utils/loan-inventory");

class YeuCauMuonService {
    constructor(db) {
        this.db = db;
        this.YeuCauMuon = db.collection("YeuCauMuonSach");
        this.Sach = db.collection("Sach");
        this.TheoDoiMuon = db.collection("TheoDoiMuonSach");
        this.DocGia = db.collection("DocGia");
    }

    // Tạo yêu cầu cho độc giả đang đăng nhập.
    // Độc giả gửi yêu cầu mượn.
    async create(maDocGia, maSach) {
        return await runInventoryTask(async () => {
            await this.expireApproved();
            await recoverPendingSettlements(this.db, maSach);

            // Kiểm tra quá hạn, vụ việc và khoản chưa thanh toán.
            await assertCanBorrow(this.db, maDocGia);

            const sach = await this.Sach.findOne({
                MaSach: maSach,
            });

            if (!sach) {
                throw new ApiError(404, "Không tìm thấy sách");
            }

            // Không tạo trùng yêu cầu còn hiệu lực.
            const existingRequest = await this.YeuCauMuon.findOne({
                MaDocGia: maDocGia,
                MaSach: maSach,
                ConHieuLuc: true,
            });

            if (existingRequest) {
                throw new ApiError(
                    409,
                    "Bạn đã có yêu cầu đang chờ xử lý hoặc chờ nhận sách này",
                );
            }

            // Không gửi thêm nếu đang mượn cùng đầu sách.
            const existingLoan = await this.TheoDoiMuon.findOne({
                MaDocGia: maDocGia,
                MaSach: maSach,
                TrangThai: "borrowing",
            });

            if (existingLoan) {
                throw new ApiError(400, "Bạn đang mượn sách này");
            }

            const borrowingCount = await this.TheoDoiMuon.countDocuments({
                MaSach: maSach,
                TrangThai: "borrowing",
            });

            const holdingCount = await this.YeuCauMuon.countDocuments({
                MaSach: maSach,
                TrangThai: "approved",
                ConHieuLuc: true,
                HanNhan: { $gte: new Date() },
            });

            const repairingCount = await countRepairing(this.db, maSach);

            const available =
                sach.SoQuyen - borrowingCount - holdingCount - repairingCount;
            if (available <= 0) {
                throw new ApiError(
                    400,
                    "Sách hiện không còn quyển có thể mượn",
                );
            }

            const document = {
                MaYeuCau: `YC-${randomUUID()}`,
                MaDocGia: maDocGia,
                MaSach: maSach,
                TenSach: sach.TenSach,
                NgayTao: new Date(),
                TrangThai: "pending",
                ConHieuLuc: true,
            };

            const result = await this.YeuCauMuon.insertOne(document);

            return {
                ...document,
                _id: result.insertedId,
            };
        });
    }

    // Lấy các yêu cầu thuộc độc giả đang đăng nhập.
    async findMine(maDocGia) {
        await this.expireApproved();
        return await this.YeuCauMuon.find({
            MaDocGia: maDocGia,
        })
            // Yêu cầu mới nhất đứng trước
            .sort({ NgayTao: -1 })
            .toArray();
    }

    // Hủy yêu cầu đang chờ duyệt của chính độc giả.
    async cancel(maYeuCau, maDocGia) {
        // Tìm theo cả mã yêu cầu và mã người sở hữu.
        const existingRequest = await this.YeuCauMuon.findOne({
            MaYeuCau: maYeuCau,
            MaDocGia: maDocGia,
        });

        if (!existingRequest) {
            throw new ApiError(404, "Không tìm thấy yêu cầu mượn của bạn");
        }

        // Kiểm tra trạng thái ngay trong điều kiện cập nhật.
        const document = await this.YeuCauMuon.findOneAndUpdate(
            {
                MaYeuCau: maYeuCau,
                MaDocGia: maDocGia,
                TrangThai: "pending",
                ConHieuLuc: true,
            },
            {
                $set: {
                    TrangThai: "cancelled",
                    ConHieuLuc: false,
                    NgayHuy: new Date(),
                },
            },
            {
                returnDocument: "after",
                includeResultMetadata: false,
            },
        );

        if (!document) {
            throw new ApiError(
                409,
                "Chỉ có thể hủy yêu cầu đang chờ duyệt. Trạng thái yêu cầu có thể đã thay đổi",
            );
        }

        return document;
    }

    // Nhân viên xem tất cả yêu cầu, có thể lọc theo trạng thái.
    // = "": Giá trị mặc định của tham số là chuỗi rỗng.
    async findAllForStaff(trangThai = "") {
        await this.expireApproved();
        const filter = {};

        // Không có trạng thái thì lấy tất cả yêu cầu.
        if (trangThai) {
            // Nếu có trạng thái, thêm thuộc tính TrangThai vào đối tượng filter.
            filter.TrangThai = trangThai;
        }

        // Yêu cầu mới nhất đứng trước.
        return await this.YeuCauMuon.find(filter)
            .sort({ NgayTao: -1 })
            .toArray();
    }

    // Kết thúc các yêu cầu đã quá hạn đến nhận.
    async expireApproved() {
        await this.YeuCauMuon.updateMany(
            {
                TrangThai: "approved",
                ConHieuLuc: true,
                HanNhan: { $lt: new Date() },
            },
            {
                $set: {
                    TrangThai: "expired",
                    ConHieuLuc: false,
                },
            },
        );
    }

    // Nhân viên duyệt hoặc từ chối yêu cầu.
    async decide(maYeuCau, msnv, dongY, lyDo) {
        return await runInventoryTask(async () => {
            // Giải phóng các yêu cầu đã hết hạn nhận.
            await this.expireApproved();

            const request = await this.YeuCauMuon.findOne({
                MaYeuCau: maYeuCau,
            });

            if (!request) {
                throw new ApiError(404, "Không tìm thấy yêu cầu");
            }

            if (
                request.TrangThai !== "pending" ||
                request.ConHieuLuc !== true
            ) {
                throw new ApiError(
                    409,
                    "Chỉ được xử lý yêu cầu đang chờ duyệt",
                );
            }

            const now = new Date();

            if (dongY) {
                await recoverPendingSettlements(this.db, request.MaSach);

                await assertCanBorrow(this.db, request.MaDocGia);

                const book = await this.Sach.findOne({
                    MaSach: request.MaSach,
                });

                if (!book) {
                    throw new ApiError(404, "Sách không còn tồn tại");
                }

                // Kiểm tra độc giả có đang mượn cùng sách không.
                const sameBookLoan = await this.TheoDoiMuon.findOne({
                    MaDocGia: request.MaDocGia,
                    MaSach: request.MaSach,
                    TrangThai: "borrowing",
                });

                if (sameBookLoan) {
                    throw new ApiError(400, "Độc giả đang mượn sách này");
                }

                // Đếm số quyển của đầu sách đang được mượn.
                const borrowingCount = await this.TheoDoiMuon.countDocuments({
                    MaSach: request.MaSach,
                    TrangThai: "borrowing",
                });

                // Đếm số quyển đã giữ cho các yêu cầu còn hạn.
                const holdingCount = await this.YeuCauMuon.countDocuments({
                    MaSach: request.MaSach,
                    TrangThai: "approved",
                    ConHieuLuc: true,
                    HanNhan: { $gte: now },
                });

                const repairingCount = await countRepairing(
                    this.db,
                    request.MaSach,
                );

                if (
                    book.SoQuyen -
                        borrowingCount -
                        holdingCount -
                        repairingCount <=
                    0
                ) {
                    throw new ApiError(
                        400,
                        "Không còn sách để duyệt yêu cầu này",
                    );
                }

                // Giới hạn mỗi độc giả có tối đa 3 quyển:
                // gồm đang mượn và đã được giữ chờ nhận.
                const readerLoans = await this.TheoDoiMuon.countDocuments({
                    MaDocGia: request.MaDocGia,
                    TrangThai: "borrowing",
                });

                const readerHolds = await this.YeuCauMuon.countDocuments({
                    MaDocGia: request.MaDocGia,
                    TrangThai: "approved",
                    ConHieuLuc: true,
                    HanNhan: { $gte: now },
                });

                if (readerLoans + readerHolds >= 3) {
                    throw new ApiError(
                        400,
                        "Độc giả đã đạt giới hạn 3 quyển đang mượn hoặc chờ nhận",
                    );
                }
            }

            // Duyệt: giữ sách trong 2 ngày tính từ thời điểm xử lý.
            const hanNhan = dongY
                ? new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000)
                : null;

            // Kiểm tra lại trạng thái ngay khi cập nhật.
            // Nếu độc giả vừa hủy, thao tác này không được ghi đè.
            const document = await this.YeuCauMuon.findOneAndUpdate(
                {
                    MaYeuCau: maYeuCau,
                    TrangThai: "pending",
                    ConHieuLuc: true,
                },
                {
                    $set: {
                        TrangThai: dongY ? "approved" : "rejected",
                        ConHieuLuc: dongY,
                        HanNhan: hanNhan,
                        NgayXuLy: now,
                        MSNVXuLy: msnv,
                        LyDo: lyDo,
                    },
                },
                {
                    returnDocument: "after",
                    includeResultMetadata: false,
                },
            );

            if (!document) {
                throw new ApiError(
                    409,
                    "Yêu cầu đã thay đổi. Vui lòng tải lại danh sách",
                );
            }

            return document;
        });
    }

    // Nhân viên xác nhận độc giả đã nhận sách.
    async handover(maYeuCau, msnv) {
        // Dùng chung hàng đợi với thao tác duyệt và cập nhật số lượng.
        return await runInventoryTask(async () => {
            const request = await this.YeuCauMuon.findOne({
                MaYeuCau: maYeuCau,
            });

            if (!request) {
                throw new ApiError(404, "Không tìm thấy yêu cầu mượn");
            }

            await recoverPendingSettlements(this.db, request.MaSach);

            // Kiểm tra yêu cầu đã có lượt mượn chưa.
            const existingLoan = await this.TheoDoiMuon.findOne({
                MaYeuCau: maYeuCau,
            });

            if (existingLoan) {
                // Đồng bộ lại yêu cầu nếu lần trước đã tạo lượt mượn
                // nhưng chưa cập nhật xong trạng thái yêu cầu.
                await this.YeuCauMuon.updateOne(
                    { _id: request._id },
                    {
                        $set: {
                            TrangThai: "collected",
                            ConHieuLuc: false,
                            NgayNhan: existingLoan.NgayMuon,
                            MSNVGiao: existingLoan.MSNVGiao,
                        },
                    },
                );

                throw new ApiError(
                    409,
                    "Yêu cầu này đã được giao sách trước đó",
                );
            }

            // Chỉ giao cho yêu cầu đã duyệt và còn hiệu lực.
            if (
                request.TrangThai !== "approved" ||
                request.ConHieuLuc !== true
            ) {
                throw new ApiError(
                    409,
                    "Chỉ được giao sách cho yêu cầu đã duyệt và còn hiệu lực",
                );
            }

            // Kiểm tra hạn nhận được lưu đúng dạng ngày.
            if (
                !(request.HanNhan instanceof Date) ||
                Number.isNaN(request.HanNhan.getTime())
            ) {
                throw new ApiError(409, "Yêu cầu chưa có hạn nhận hợp lệ");
            }

            // Kiểm tra lại điều kiện mượn ngay trước khi giao sách.
            await assertCanBorrow(this.db, request.MaDocGia);

            const sach = await this.Sach.findOne({
                MaSach: request.MaSach,
            });

            if (!sach) {
                throw new ApiError(404, "Không tìm thấy sách");
            }

            // Không giao thêm cùng đầu sách nếu độc giả đang mượn nó.
            const sameBookLoan = await this.TheoDoiMuon.findOne({
                MaDocGia: request.MaDocGia,
                MaSach: request.MaSach,
                TrangThai: "borrowing",
            });

            if (sameBookLoan) {
                throw new ApiError(409, "Độc giả đang mượn sách này");
            }

            // Kiểm tra lại số lượng đang được sử dụng.
            const borrowingCount = await this.TheoDoiMuon.countDocuments({
                MaSach: request.MaSach,
                TrangThai: "borrowing",
            });

            const holdingCount = await this.YeuCauMuon.countDocuments({
                MaSach: request.MaSach,
                TrangThai: "approved",
                ConHieuLuc: true,
                HanNhan: { $gte: new Date() },
            });

            const repairingCount = await countRepairing(
                this.db,
                request.MaSach,
            );

            if (borrowingCount + holdingCount + repairingCount > sach.SoQuyen) {
                throw new ApiError(
                    409,
                    "Số lượng sách không còn phù hợp. Vui lòng kiểm tra lại",
                );
            }
            const now = new Date();

            // Không giao sách nếu đã quá hạn nhận.
            if (request.HanNhan < now) {
                await this.YeuCauMuon.updateOne(
                    { _id: request._id },
                    {
                        $set: {
                            TrangThai: "expired",
                            ConHieuLuc: false,
                        },
                    },
                );

                throw new ApiError(409, "Yêu cầu đã hết hạn nhận sách");
            }

            // Tính hạn trả sau 14 ngày kể từ lúc giao.
            const hanTra = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

            // Giữ các thuộc tính gốc của TheoDoiMuonSach,
            // bổ sung thông tin phục vụ quản lý lượt mượn.
            const loan = {
                MaTheoDoiMuon: `MUON-${randomUUID()}`,
                MaYeuCau: request.MaYeuCau,
                MaDocGia: request.MaDocGia,
                MaSach: request.MaSach,
                TenSach: sach.TenSach,
                DonGiaKhiMuon: sach.DonGia,
                NgayMuon: now,
                NgayTra: null,
                HanTra: hanTra,
                TrangThai: "borrowing",
                MSNVGiao: msnv,
            };

            // Tạo lượt mượn trước, không xóa yêu cầu.
            const result = await this.TheoDoiMuon.insertOne(loan);

            // Kết thúc quy trình yêu cầu vì độc giả đã nhận sách.
            await this.YeuCauMuon.updateOne(
                { _id: request._id },
                {
                    $set: {
                        TrangThai: "collected",
                        ConHieuLuc: false,
                        NgayNhan: now,
                        MSNVGiao: msnv,
                    },
                },
            );

            return {
                ...loan,
                _id: result.insertedId,
            };
        });
    }
}

module.exports = YeuCauMuonService;
