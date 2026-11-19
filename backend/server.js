// lấy đối tượng app từ file app.js
const app = require("./app");
const config = require("./app/config");
const MongoDB = require("./app/utils/mongodb.util");
const initializeDatabase = require("./app/utils/database.init");

async function startServer() {
    try {
        const db = await MongoDB.connect(config.db.uri, config.db.name);

        console.log(`Đã kết nối MongoDB: ${config.db.name}`);

        await initializeDatabase(db);

        // app.listen(): Khởi động server.
        app.listen(config.app.port, () => {
            console.log(
                `Backend đang chạy tại http://localhost:${config.app.port}`,
            );
        });
    } catch (error) {
        console.error("Không thể khởi động backend:", error.message);
        // Kết thúc với trạng thái có lỗi.
        process.exit(1);
    }
}

startServer();
