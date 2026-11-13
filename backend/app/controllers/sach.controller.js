const SachService = require("../services/sach.service");
const MongoDB = require("../utils/mongodb.util");

exports.findAll = async (req, res, next) => {
    try {
        const sachService = new SachService(MongoDB.db);

        const documents = await sachService.findAll();

        return res.json(documents);
    } catch (error) {
        return next(error);
    }
};
