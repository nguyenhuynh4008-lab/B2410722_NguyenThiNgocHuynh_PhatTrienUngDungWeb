const { MongoClient } = require("mongodb");

class MongoDB {
    static client = null;
    static db = null;

    static async connect(uri, databaseName) {
        if (this.client) {
            return this.db;
        }

        const client = new MongoClient(uri, {
            serverSelectionTimeoutMS: 5000,
        });

        try {
            await client.connect();

            const db = client.db(databaseName);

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
