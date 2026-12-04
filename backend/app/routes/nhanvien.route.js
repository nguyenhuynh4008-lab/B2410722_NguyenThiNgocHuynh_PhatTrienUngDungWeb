const express = require("express");
const nhanVien = require("../controllers/nhanvien.controller");
const { verifyQuanLy } = require("../middlewares/auth.middleware");

const router = express.Router();

// Tất cả API bên dưới đều yêu cầu quyền quản lý.
router.use(verifyQuanLy);

router.route("/").get(nhanVien.findAll).post(nhanVien.create);

router.put("/:msnv/trangthai", nhanVien.updateStatus);

router.route("/:msnv").get(nhanVien.findOne).put(nhanVien.update);

module.exports = router;
