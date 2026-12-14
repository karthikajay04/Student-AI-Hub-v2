// src/controllers/history.controller.js
const historyService = require("../services/history.service");

exports.list = async (req, res) => {
  try {
    const { toolType = "all", search = "", limit = 30 } = req.query;
    const items = await historyService.listHistory({
      userId: req.user.id,
      toolType,
      search,
      limit,
    });
    return res.status(200).json({ items });
  } catch (err) {
    console.error("History list error:", err.message);
    return res.status(500).json({ error: "Failed to fetch history." });
  }
};

exports.create = async (req, res) => {
  try {
    const { toolType, title, input, output, provider } = req.body;
    if (!toolType) {
      return res.status(400).json({ error: "toolType is required." });
    }
    const item = await historyService.saveHistory({
      userId: req.user.id,
      toolType,
      title,
      input,
      output,
      provider,
    });
    return res.status(201).json({ item });
  } catch (err) {
    console.error("History save error:", err.message);
    return res.status(500).json({ error: "Failed to save history." });
  }
};

exports.remove = async (req, res) => {
  try {
    const deleted = await historyService.deleteHistory({
      userId: req.user.id,
      id: req.params.id,
    });
    if (!deleted) {
      return res.status(404).json({ error: "History item not found." });
    }
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error("History delete error:", err.message);
    return res.status(500).json({ error: "Failed to delete history item." });
  }
};

exports.clear = async (req, res) => {
  try {
    const { toolType = "all" } = req.query;
    await historyService.clearHistory({ userId: req.user.id, toolType });
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error("History clear error:", err.message);
    return res.status(500).json({ error: "Failed to clear history." });
  }
};
