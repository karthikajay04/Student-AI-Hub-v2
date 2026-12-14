// src/controllers/codeAgent.controller.js
const codeAgentService = require("../services/codeAgent.service");

async function handleCodeAgentStep(req, res) {
  try {
    const userId = req.user?.id;
    const { task, rootName, visibleTree, history, service = "gemini" } = req.body || {};

    if (!task || !String(task).trim()) {
      return res.status(400).json({ error: "Task prompt is required." });
    }

    const result = await codeAgentService.nextCodingStep({
      userId,
      task,
      rootName,
      visibleTree,
      history,
      service,
    });

    return res.json(result);
  } catch (err) {
    console.error("Code agent step error:", err.message);
    return res.status(500).json({ error: err.message || "Code agent step failed." });
  }
}

module.exports = { handleCodeAgentStep };
