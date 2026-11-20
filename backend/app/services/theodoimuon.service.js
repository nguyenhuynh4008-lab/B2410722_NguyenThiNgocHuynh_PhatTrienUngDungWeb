const ApiError = require("../api-error");
const runInventoryTask = require("../utils/inventory-queue");

class TheoDoiMuonService {
    constructor(db) {
        this.TheoDoiMuon = db.collection("TheoDoiMuonSach");
    }

    // Bổ sung thông tin quá hạn vào kết quả trả về.
    // documents: mảng các lượt mượn đã lấy từ MongoDB.
    addOverdueInfo(documents) {
        const now = new Date();

        return documents.map((document) => ({
            // sao chép các thuộc tính của lượt mượn.
            ...document,

            // Chỉ lượt đang mượn và đã vượt hạn trả mới là quá hạn.
            QuaHan:
                document.TrangThai === "borrowing" &&
                //
                document.HanTra instanceof Date &&
                document.HanTra < now,
        }));
    }

    // Độc giả xem các lượt mượn của chính mình.
    async findMine(maDocGia) {
        const documents = await this.TheoDoiMuon.find({
            MaDocGia: maDocGia,
        })
            .sort({ NgayMuon: -1 })
            .toArray();
        // đưa danh sách lượt mượn vào hàm tính quá hạn, rồi trả kết quả đã xử lý về nơi gọi.
        return this.addOverdueInfo(documents);
    }

    // Nhân viên xem tất cả lượt mượn, có thể lọc trạng thái.
    async findAllForStaff(trangThai = "") {
        const filter = {};

        if (trangThai) {
            filter.TrangThai = trangThai;
        }

        const documents = await this.TheoDoiMuon.find(filter)
            .sort({ NgayMuon: -1 })
            .toArray();

        return this.addOverdueInfo(documents);
    }

    // Nhân viên xác nhận nhận lại sách từ độc giả.
    async returnBook(maTheoDoiMuon, msnv) {
        return await runInventoryTask(async () => {
            // Kiểm tra lượt mượn có tồn tại không.
            const existingLoan = await this.TheoDoiMuon.findOne({
                MaTheoDoiMuon: maTheoDoiMuon,
            });

            if (!existingLoan) {
                throw new ApiError(404, "Không tìm thấy lượt mượn");
            }

            // Chỉ cập nhật lượt đang mượn và chưa có ngày trả.
            const document = await this.TheoDoiMuon.findOneAndUpdate(
                {
                    MaTheoDoiMuon: maTheoDoiMuon,
                    TrangThai: "borrowing",
                    NgayTra: null,
                },
                {
                    $set: {
                        TrangThai: "returned",
                        NgayTra: new Date(),
                        MSNVNhanTra: msnv,
                    },
                },
                {
                    returnDocument: "after",
                    includeResultMetadata: false,
                },
            );

            // Ngăn nhận trả nhiều lần cho cùng lượt mượn.
            if (!document) {
                throw new ApiError(
                    409,
                    "Lượt mượn không còn ở trạng thái đang mượn hoặc đã được trả",
                );
            }

            return document;
        });
    }
}

module.exports = TheoDoiMuonService;
