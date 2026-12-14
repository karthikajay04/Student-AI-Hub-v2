// src/controllers/keys.controller.js
const userKeysService = require("../services/userKeys.service");
const geminiService = require("../services/gemini.service");
const cerebrasService = require("../services/cerebras.service");
const openrouterService = require("../services/openrouter.service");
const llamaService = require("../services/llama.service");
const ollamaService = require("../services/ollama.service");

const SERVICE_MAP = {
  gemini: geminiService,
  cerebras: cerebrasService,
  openrouter: openrouterService,
  llama: llamaService,
  ollama: ollamaService,
};

exports.listKeys = async (req, res) => {
  try {
    const keys = await userKeysService.listUserKeyStatuses(req.user.id);
    return res.status(200).json({ keys });
  } catch (err) {
    console.error("listKeys error:", err.message);
    return res.status(500).json({ error: "Failed to load API key settings." });
  }
};

exports.saveKey = async (req, res) => {
  try {
    const { provider } = req.params;
    const { apiKey, modelOverride = "" } = req.body;
    const saved = await userKeysService.saveUserKey({
      userId: req.user.id,
      provider,
      apiKey,
      modelOverride,
    });
    return res.status(200).json({ saved });
  } catch (err) {
    return res.status(400).json({ error: err.message || "Failed to save API key." });
  }
};

exports.deleteKey = async (req, res) => {
  try {
    const { provider } = req.params;
    await userKeysService.deleteUserKey({ userId: req.user.id, provider });
    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(400).json({ error: err.message || "Failed to delete API key." });
  }
};

exports.testKey = async (req, res) => {
  const { provider } = req.params;
  const svc = SERVICE_MAP[provider];
  if (!svc) {
    return res.status(400).json({ error: `Unsupported provider: ${provider}` });
  }

  const startedAt = Date.now();
  try {
    // Allow testing either a freshly typed key OR the user's already-saved key
    const savedConfigs = await userKeysService.getUserProviderConfigs(req.user.id);
    const saved = savedConfigs[provider] || {};
    const overrideKey = req.body.apiKey ? String(req.body.apiKey).trim() : "";
    const overrideModel = req.body.modelOverride ? String(req.body.modelOverride).trim() : "";

    const opts = {
      apiKey: provider === "ollama" ? undefined : overrideKey || saved.apiKey,
      host: provider === "ollama" ? overrideKey || saved.host : undefined,
      model: overrideModel || saved.model,
    };

    const result = await svc.generate("Reply with exactly: OK", "You are a connectivity test.", opts);
    return res.status(200).json({
      ok: true,
      provider,
      model: result.model,
      latencyMs: Date.now() - startedAt,
      reply: String(result.text || "").slice(0, 80),
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      provider,
      latencyMs: Date.now() - startedAt,
      error: err.message || "Connection test failed.",
    });
  }
};
