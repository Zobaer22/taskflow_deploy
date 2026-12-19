const express = require("express");
const router = express.Router();
const { loginUser } = require("../controllers/user_control");

router.post("/login", loginUser);

module.exports = router;