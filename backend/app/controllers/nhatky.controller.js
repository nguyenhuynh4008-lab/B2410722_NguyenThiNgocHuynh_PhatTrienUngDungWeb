const NhatKyQueryService = require("../services/nhatky-query.service");
const MongoDB = require("../utils/mongodb.util");

exports.findAll = async (req, res, next) => {
    res.set("Cache-Control", "no-store");

    try {
        const service = new NhatKyQueryService(MongoDB.db);

        return res.json(await service.findAll(req.query));
    } catch (error) {
        return next(error);
    }
};
