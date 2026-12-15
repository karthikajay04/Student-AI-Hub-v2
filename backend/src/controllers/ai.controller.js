// src/controllers/ai.controller.js
const aiGateway = require("../services/aiGateway.service");
const openrouterService = require("../services/openrouter.service");
const { getUserProviderConfigs } = require("../services/userKeys.service");
const { getTelemetrySummary } = require("../services/telemetry.service");
const {
  AI_TUTOR_STREAM,
  CODE_GENERATOR,
  CODE_DEBUGGER,
} = require("../prompts/systemPrompts");

const MAX_PROMPT_CHARS = 16000;

function formatHistoryContext(history = []) {
  if (!Array.isArray(history) || history.length === 0) return "";
  return history
    .slice(-6)
    .map((m) => {
      const role = m.role === "assistant" || m.sender === "bot" ? "Assistant" : "User";
      const text = String(m.content || m.text || "").trim().slice(0, 1500);
      return text ? `${role}: ${text}` : "";
    })
    .filter(Boolean)
    .join("\n");
}

// 🧠 Universal Generation Controller (Resilient Failover + Cache + Telemetry)
const handleGeneration = async (req, res) => {
  const { prompt, service = "gemini", useCache = true } = req.body;
  const cleanPrompt = String(prompt || "").trim();

  if (!cleanPrompt) {
    return res.status(400).json({ error: "Prompt is required." });
  }
  if (cleanPrompt.length > MAX_PROMPT_CHARS) {
    return res.status(400).json({ error: `Prompt exceeds maximum length (${MAX_PROMPT_CHARS} characters).` });
  }

  try {
    const result = await aiGateway.generate({
      prompt: cleanPrompt,
      systemPrompt: AI_TUTOR_STREAM,
      service,
      userId: req.user?.id || null,
      endpoint: "generate",
      useCache,
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error(`AI Generation Error (${service}):`, error.message);
    return res.status(502).json({ error: error.message || "AI generation failed across all providers." });
  }
};

// 🌊 Server-Sent Events (SSE) Streaming Generation Controller
const handleStreamGeneration = async (req, res) => {
  const { prompt, history = [], service = "gemini" } = req.body;
  const cleanPrompt = String(prompt || "").trim();

  if (!cleanPrompt) {
    return res.status(400).json({ error: "Prompt is required." });
  }
  if (cleanPrompt.length > MAX_PROMPT_CHARS) {
    return res.status(400).json({ error: `Prompt exceeds maximum length (${MAX_PROMPT_CHARS} characters).` });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  let clientClosed = false;
  req.on("close", () => {
    clientClosed = true;
  });

  const historyBlock = formatHistoryContext(history);
  const fullPrompt = historyBlock
    ? `Recent Conversation:\n${historyBlock}\n\nLatest User Message:\n${cleanPrompt}`
    : cleanPrompt;

  try {
    const stream = aiGateway.generateStream({
      prompt: fullPrompt,
      systemPrompt: AI_TUTOR_STREAM,
      service,
      userId: req.user?.id || null,
      endpoint: "generate_stream",
    });

    for await (const event of stream) {
      if (clientClosed) break;
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
    if (!clientClosed) res.end();
  } catch (error) {
    console.error(`AI Stream Error (${service}):`, error.message);
    if (!clientClosed) {
      res.write(`data: ${JSON.stringify({ type: "error", error: error.message })}\n\n`);
      res.end();
    }
  }
};

// ⚡ Specialized Code Generator Controller (OpenRouter Muse Ember primary + automatic failover)
const handleCodeGeneration = async (req, res) => {
  try {
    const { prompt, service = "openrouter" } = req.body;

    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ error: "Prompt is required." });
    }

    const result = await aiGateway.generate({
      prompt,
      systemPrompt: CODE_GENERATOR,
      service,
      userId: req.user?.id || null,
      endpoint: "codegen",
    });

    return res.status(200).json({
      output: result.text,
      source: result.source,
      meta: result.meta,
    });
  } catch (error) {
    console.error("CodeGen Error:", error.message);
    return res.status(502).json({ error: "Failed to generate code." });
  }
};

// 🐛 Code Debugger Controller (OpenRouter Nemotron primary + automatic failover)
const handleDebugCode = async (req, res) => {
  try {
    const { code, service = "nemotron" } = req.body;

    if (!code || !code.trim()) {
      return res.status(400).json({ error: "Code input is required." });
    }

    const result = await aiGateway.generate({
      prompt: code,
      systemPrompt: CODE_DEBUGGER,
      service,
      userId: req.user?.id || null,
      endpoint: "debug",
    });

    return res.status(200).json({
      output: result.text.trim(),
      source: result.source,
      meta: result.meta,
    });
  } catch (error) {
    console.error("Code Debug Error:", error.message);
    return res.status(502).json({ error: "Failed to debug code." });
  }
};

// 📊 AI Gateway Telemetry & Health Controller (Strictly User-Scoped)
const handleTelemetry = async (req, res) => {
  try {
    const userId = req.user?.id || null;
    const [summary, gateway] = await Promise.all([
      getTelemetrySummary(userId),
      aiGateway.getGatewayHealth(userId),
    ]);
    return res.status(200).json({
      ...summary,
      gateway,
    });
  } catch (error) {
    console.error("Telemetry Error:", error.message);
    return res.status(500).json({ error: "Failed to fetch telemetry." });
  }
};

// Internal helper used by Roadmap, Resume, YouTube controllers
const handleGenerationInternal = async ({
  prompt,
  systemPrompt,
  service = "gemini",
  userId = null,
  endpoint = "internal",
  useCache = true,
}) => {
  return aiGateway.generate({
    prompt,
    systemPrompt,
    service,
    userId,
    endpoint,
    useCache,
  });
};

// OpenRouter Decisions API (Perplexity Decider V1.3 — structured noul/choice/score evaluation)
const handleOpenRouterDecision = async (req, res) => {
  try {
    const { state, questions, model } = req.body;
    if (!state || !questions || typeof questions !== "object") {
      return res.status(400).json({ error: "Both 'state' and 'questions' are required." });
    }
    const userConfigs = req.user?.id ? await getUserProviderConfigs(req.user.id) : {};
    const result = await openrouterService.decide({
      state,
      questions,
      apiKey: userConfigs?.openrouter?.apiKey,
      model,
    });
    return res.status(200).json(result);
  } catch (error) {
    console.error("OpenRouter Decision Error:", error.message);
    return res.status(500).json({ error: error.message || "Decision evaluation failed." });
  }
};

module.exports = {
  handleGeneration,
  handleStreamGeneration,
  handleCodeGeneration,
  handleDebugCode,
  handleOpenRouterDecision,
  handleTelemetry,
  handleGenerationInternal,
};
