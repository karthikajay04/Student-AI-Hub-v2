// src/routes/keys.routes.js
const express = require("express");
const auth = require("../middleware/auth");
const { aiLimiter } = require("../middleware/rateLimit");
const keysController = require("../controllers/keys.controller");

const router = express.Router();

router.use(auth);

router.get("/", keysController.listKeys);
router.put("/:provider", keysController.saveKey);
router.delete("/:provider", keysController.deleteKey);
router.post("/:provider/test", aiLimiter, keysController.testKey);

module.exports = router;
