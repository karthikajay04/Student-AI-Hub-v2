// src/routes/interview.routes.js
const express = require("express");
const auth = require("../middleware/auth");
const { aiLimiter } = require("../middleware/rateLimit");
const interviewController = require("../controllers/interview.controller");

const router = express.Router();

router.use(auth);

router.get("/sheets", interviewController.getSheets);
router.post("/sheets/join", interviewController.joinSheet);
router.get("/streak", interviewController.getStreak);
router.post("/practice/toggle", interviewController.togglePractice);
router.post("/practice/verify", aiLimiter, interviewController.verifyPracticeCode);
router.get("/analytics", interviewController.getAnalytics);

router.get("/sessions", interviewController.listSessions);
router.get("/sessions/:id", interviewController.getSession);
router.post("/sessions", aiLimiter, interviewController.startSession);
router.post("/custom-jd", aiLimiter, interviewController.startCustomJd);
router.post("/sessions/:id/turn", aiLimiter, interviewController.submitTurn);
router.post("/sessions/:id/grade", aiLimiter, interviewController.gradeSession);
router.post("/sessions/:id/simulate", interviewController.simulateScale);

module.exports = router;
