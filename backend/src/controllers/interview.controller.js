// src/controllers/interview.controller.js
const interviewService = require("../services/interview.service");
const { simulateArchitectureScale } = require("../services/scaleSimulator.service");

exports.getSheets = async (req, res) => {
  try {
    const data = await interviewService.getUserSheetsAndProgress(req.user.id);
    return res.status(200).json(data);
  } catch (err) {
    console.error("getSheets error:", err.message);
    return res.status(500).json({ error: "Failed to load mastery sheets." });
  }
};

exports.joinSheet = async (req, res) => {
  try {
    const { sheetId = "blind-75" } = req.body || {};
    const result = await interviewService.joinSheet(req.user.id, sheetId);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ error: "Failed to join sheet." });
  }
};

exports.getStreak = async (req, res) => {
  try {
    const data = await interviewService.getStreakAndBadges(req.user.id);
    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({ error: "Failed to load streak and badges." });
  }
};

exports.verifyPracticeCode = async (req, res) => {
  try {
    const { moduleId, problemId, language = "javascript", code, testResults, service = "gemini" } =
      req.body || {};
    if (!moduleId || !problemId) {
      return res.status(400).json({ error: "moduleId and problemId are required." });
    }
    if (String(code || "").length > 24000) {
      return res.status(400).json({ error: "Code submission exceeds maximum length (24,000 chars)." });
    }
    const result = await interviewService.verifyAndMarkProblem({
      userId: req.user.id,
      moduleId,
      problemId,
      language,
      code,
      testResults,
      service,
    });
    return res.status(200).json(result);
  } catch (err) {
    console.error("verifyPracticeCode error:", err.message);
    return res.status(400).json({ error: err.message || "Code verification failed." });
  }
};

exports.togglePractice = async (req, res) => {
  try {
    const { moduleId, problemId } = req.body;
    if (!moduleId || !problemId) {
      return res.status(400).json({ error: "moduleId and problemId are required." });
    }
    const result = await interviewService.togglePracticeProblem(
      req.user.id,
      moduleId,
      problemId
    );
    return res.status(200).json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
};

exports.startSession = async (req, res) => {
  try {
    const { mode = "dsa", moduleId = "", company = "general", role = "SDE-1", service = "gemini" } =
      req.body;
    const session = await interviewService.startSession({
      userId: req.user.id,
      mode,
      moduleId,
      company,
      role,
      service,
    });
    return res.status(201).json({ session });
  } catch (err) {
    console.error("startSession error:", err.message);
    return res.status(500).json({ error: err.message || "Failed to start interview session." });
  }
};

exports.listSessions = async (req, res) => {
  try {
    const sessions = await interviewService.listSessions(req.user.id);
    return res.status(200).json({ sessions });
  } catch (err) {
    return res.status(500).json({ error: "Failed to list interview sessions." });
  }
};

exports.getSession = async (req, res) => {
  try {
    const session = await interviewService.getSession(req.user.id, req.params.id);
    if (!session) return res.status(404).json({ error: "Interview session not found." });
    return res.status(200).json({ session });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load interview session." });
  }
};

exports.submitTurn = async (req, res) => {
  try {
    const { message, code, diagram, testResults, requestHint = false, service = "gemini" } =
      req.body || {};
    if (String(message || "").length > 8000) {
      return res.status(400).json({ error: "Message exceeds maximum length (8,000 chars)." });
    }
    if (String(code || "").length > 24000) {
      return res.status(400).json({ error: "Code snapshot exceeds maximum length (24,000 chars)." });
    }
    const result = await interviewService.submitTurn({
      userId: req.user.id,
      sessionId: req.params.id,
      message,
      code,
      diagram,
      testResults,
      requestHint,
      service,
    });
    return res.status(200).json(result);
  } catch (err) {
    console.error("submitTurn error:", err.message);
    return res.status(502).json({ error: err.message || "Interview turn failed." });
  }
};

exports.gradeSession = async (req, res) => {
  try {
    const { code, diagram, testResults, elapsedSeconds = 0, service = "gemini" } = req.body;
    const result = await interviewService.finishAndGradeSession({
      userId: req.user.id,
      sessionId: req.params.id,
      code,
      diagram,
      testResults,
      elapsedSeconds,
      service,
    });
    return res.status(200).json(result);
  } catch (err) {
    console.error("gradeSession error:", err.message);
    return res.status(502).json({ error: err.message || "Failed to grade interview." });
  }
};

exports.simulateScale = async (req, res) => {
  try {
    const { diagram, targetRps = 50000 } = req.body;
    const report = simulateArchitectureScale(diagram, Number(targetRps) || 50000);
    return res.status(200).json({ report });
  } catch (err) {
    return res.status(400).json({ error: err.message || "Scale simulation failed." });
  }
};

exports.startCustomJd = async (req, res) => {
  try {
    const { jobDescription, companyName, role, mode = "dsa", service = "gemini" } = req.body || {};
    if (String(jobDescription || "").length > 12000) {
      return res.status(400).json({ error: "Job description exceeds maximum length (12,000 chars)." });
    }
    const session = await interviewService.startCustomJdSession({
      userId: req.user.id,
      jobDescription,
      companyName,
      role,
      mode,
      service,
    });
    return res.status(201).json({ session });
  } catch (err) {
    console.error("startCustomJd error:", err.message);
    return res.status(400).json({ error: err.message || "Failed to generate custom JD interview." });
  }
};

exports.getAnalytics = async (req, res) => {
  try {
    const analytics = await interviewService.getProgressAnalytics(req.user.id);
    return res.status(200).json(analytics);
  } catch (err) {
    console.error("getAnalytics error:", err.message);
    return res.status(500).json({ error: "Failed to load readiness analytics." });
  }
};
