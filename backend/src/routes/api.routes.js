const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const { aiLimiter } = require("../middleware/rateLimit");
const { upload } = require("../middleware/upload");

const aiController = require("../controllers/ai.controller");
const agentController = require("../controllers/agent.controller");
const codeAgentController = require("../controllers/codeAgent.controller");
const resumeController = require("../controllers/resume.controller");
const youtubeController = require("../controllers/youtube.controller");

const authRoutes = require("./auth.routes");
const contactRoute = require("./contact");
const notesRoutes = require("./notes.routes");
const roadmapRoutes = require("./roadmap.routes");
const ragRoutes = require("./rag.routes");
const historyRoutes = require("./history.routes");
const keysRoutes = require("./keys.routes");
const interviewRoutes = require("./interview.routes");
const profileRoutes = require("./profile.routes");
const collabRoutes = require("./collab.routes");

// -------------------- AI GENERATION ROUTES (PROTECTED) --------------------
router.post("/generate", auth, aiLimiter, aiController.handleGeneration);
router.post("/generate/stream", auth, aiLimiter, aiController.handleStreamGeneration);
router.post("/agent/chat", auth, aiLimiter, agentController.handleAgentChat);
router.post("/code-agent/step", auth, aiLimiter, codeAgentController.handleCodeAgentStep);
router.post("/codegen", auth, aiLimiter, aiController.handleCodeGeneration);
router.post("/debug", auth, aiLimiter, aiController.handleDebugCode);
router.post("/openrouter/decide", auth, aiLimiter, aiController.handleOpenRouterDecision);
router.get("/telemetry", auth, aiController.handleTelemetry);

// -------------------- DOCUMENT & VIDEO AI ROUTES (PROTECTED) --------------------
router.post("/analyze-resume", auth, aiLimiter, upload.single("resume"), resumeController.handleResume);
router.post("/summarize-text", auth, aiLimiter, upload.single("file"), resumeController.handleTextSummarization);
router.post("/summarize-video", auth, aiLimiter, youtubeController.handleVideoSummary);

// -------------------- AUTH, CONTACT, NOTES, ROADMAP & RAG --------------------
router.use("/auth", authRoutes);
router.use("/contact", contactRoute);
router.use("/notes", notesRoutes);
router.use("/roadmap", roadmapRoutes);
router.use("/rag", ragRoutes);
router.use("/history", historyRoutes);
router.use("/keys", keysRoutes);
router.use("/interview", interviewRoutes);
router.use("/profile", profileRoutes);
router.use("/collab", collabRoutes);

module.exports = router;
