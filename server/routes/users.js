const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { searchUsers } = require("../controllers/userControllers");
const router = express.Router();
const searchRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

router.get("/search", searchRateLimit, searchUsers);

module.exports = router;
