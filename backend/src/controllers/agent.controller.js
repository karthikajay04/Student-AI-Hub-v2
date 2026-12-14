// src/controllers/agent.controller.js
const { runAgent } = require("../services/agent.service");

const MAX_MESSAGE_CHARS = 16000;

exports.handleAgentChat = async (req, res) => {
  try {
    const { message, history = [], service = "gemini" } = req.body || {};
    const clean = String(message || "").trim();

    if (!clean) {
      return res.status(400).json({ error: "Message is required." });
    }
    if (clean.length > MAX_MESSAGE_CHARS) {
      return res.status(400).json({
        error: `Message exceeds maximum length (${MAX_MESSAGE_CHARS} characters).`,
      });
    }

    const result = await runAgent({
      userId: req.user.id,
      message: clean,
      history: Array.isArray(history) ? history : [],
      service,
    });

    return res.status(200).json(result);
  } catch (err) {
    console.error("Agent error:", err.message);
    return res.status(502).json({ error: err.message || "Agent execution failed." });
  }
};
