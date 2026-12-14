// src/routes/rag.routes.js
const express = require("express");
const auth = require("../middleware/auth");
const { aiLimiter } = require("../middleware/rateLimit");
const { upload } = require("../middleware/upload");
const ragController = require("../controllers/rag.controller");

const router = express.Router();

router.use(auth);

router.get("/documents", ragController.list);
router.delete("/documents/:id", ragController.remove);
router.post("/ingest", aiLimiter, upload.single("file"), ragController.ingest);
router.post("/query", aiLimiter, ragController.query);
router.post("/flashcards", aiLimiter, ragController.flashcards);

module.exports = router;
