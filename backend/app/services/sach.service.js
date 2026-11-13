class SachService {
    constructor(db) {
        this.Sach = db.collection("Sach");
    }

    async findAll() {
        return await this.Sach.find({}).sort({ MaSach: 1 }).toArray();
    }
}

module.exports = SachService;
