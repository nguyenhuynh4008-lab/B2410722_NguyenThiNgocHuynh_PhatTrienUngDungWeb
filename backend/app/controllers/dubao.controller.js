const MongoDB = require("../utils/mongodb.util");
const DuBaoService = require("../services/dubao.service");

exports.predict = async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    try {
        return res.json(await DuBaoService.predict(MongoDB.db));
    } catch (error) {
        return next(error);
    }
};
