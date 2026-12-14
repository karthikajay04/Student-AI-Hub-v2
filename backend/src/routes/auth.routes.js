const express = require("express");
const router = express.Router();
const authController = require("../controllers/auth.controller");
const { authLimiter } = require("../middleware/rateLimit");

router.post("/login", authLimiter, authController.login);
router.post("/signup", authLimiter, authController.signup);
router.post("/demo", authLimiter, authController.demoLogin);
router.get("/me", authController.me);

// GOOGLE LOGIN
router.get("/google", authController.googleLogin);
router.get("/google/callback", authController.googleCallback);

module.exports = router;
