const { MongoClient } = require("mongodb");

class MongoDB {
    static client = null;
    static db = null;

    // async: Khai báo hàm connect() là hàm bất đồng bộ để có thể sử dụng await.
    static async connect(uri, databaseName) {
        if (this.client) {
            return this.db;
        }

        const client = new MongoClient(uri, {
            // cấu hình thời gian tối đa chờ tìm máy chủ MongoDB.
            serverSelectionTimeoutMS: 5000,
        });

        try {
            // Chờ MongoDB kết nối thành công.
            await client.connect();

            const db = client.db(databaseName);

            //gửi lệnh ping đến MongoDB để kiểm tra xem MongoDB có đang phản hồi hay không
            await db.command({ ping: 1 });

            this.client = client;
            this.db = db;

            return this.db;
        } catch (error) {
            await client.close();
            throw error;
        }
    }
}

module.exports = MongoDB;
