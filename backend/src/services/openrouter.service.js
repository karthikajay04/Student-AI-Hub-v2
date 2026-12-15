// src/services/openrouter.service.js
const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_DECISIONS_URL = "https://openrouter.ai/api/v1/decisions";

const OPENROUTER_MODELS = {
  openrouter: process.env.OPENROUTER_MODEL || "meta/muse-ember-1.1:free",
  nemotron: process.env.OPENROUTER_NEMOTRON_MODEL || "nvidia/nemotron-3.5-super-vl:free",
  gemma4: process.env.OPENROUTER_GEMMA4_MODEL || "google/gemma-4-26b-a4b-it:free",
  decider: process.env.OPENROUTER_DECIDER_MODEL || "perplexity/pplx-decider-v1.3:free",
};

const DEFAULT_MODEL = OPENROUTER_MODELS.openrouter;

function cleanAIResponse(text = "") {
  return text
    .replace(/<\/?s>/gi, "")
    .replace(/\[OUT\]|\[\/OUT\]/gi, "")
    .replace(/\[INST\]|\[\/INST\]/gi, "")
    .replace(/<\|.*?\|>/g, "")
    .trim();
}

function buildHeaders(apiKey) {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "HTTP-Referer": process.env.FRONTEND_URL || "http://localhost:5173",
    "X-Title": "Student AI Hub",
  };
}

function buildPayload(prompt, systemPrompt, modelName, stream = false) {
  const messages = [];
  if (systemPrompt) {
    messages.push({ role: "system", content: systemPrompt });
  }
  messages.push({ role: "user", content: prompt });

  // Reasoning models share the output budget with the visible answer, so reserve >= 2000 tokens
  const payload = {
    model: modelName,
    messages,
    max_tokens: 4096,
    stream,
  };

  if (modelName.includes("muse-ember")) {
    payload.reasoning = { effort: "medium" };
  }

  return payload;
}

function createOpenRouterProvider(defaultModel, sourceName = "openrouter") {
  async function generate(prompt, systemPrompt, opts = {}) {
    const apiKey = opts.apiKey || process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error("OpenRouter API key is not configured. Add it in Profile -> API Keys.");
    }

    const modelName = opts.model || defaultModel;
    const response = await fetch(OPENROUTER_CHAT_URL, {
      method: "POST",
      headers: buildHeaders(apiKey),
      body: JSON.stringify(buildPayload(prompt, systemPrompt, modelName, false)),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const apiErr = data?.error?.message || `HTTP ${response.status} ${response.statusText}`;
      throw new Error(`OpenRouter (${modelName}) error: ${apiErr}`);
    }

    if (!data?.choices?.length) {
      throw new Error(`No response choices returned from OpenRouter (${modelName}).`);
    }

    const rawText = data.choices[0].message?.content || "";
    return {
      text: cleanAIResponse(rawText),
      source: sourceName,
      model: modelName,
    };
  }

  async function* generateStream(prompt, systemPrompt, opts = {}) {
    const apiKey = opts.apiKey || process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error("OpenRouter API key is not configured. Add it in Profile -> API Keys.");
    }

    const modelName = opts.model || defaultModel;
    const response = await fetch(OPENROUTER_CHAT_URL, {
      method: "POST",
      headers: buildHeaders(apiKey),
      body: JSON.stringify(buildPayload(prompt, systemPrompt, modelName, true)),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const apiErr = data?.error?.message || `HTTP ${response.status} ${response.statusText}`;
      throw new Error(`OpenRouter (${modelName}) stream error: ${apiErr}`);
    }

    if (!response.body) {
      throw new Error(`OpenRouter (${modelName}) returned an empty stream body.`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || !line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") return;

          try {
            const parsed = JSON.parse(payload);
            const delta = parsed?.choices?.[0]?.delta?.content;
            if (delta) {
              yield delta;
            }
          } catch {
            // Ignore partial or comment SSE lines
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  return { generate, generateStream, MODEL_NAME: defaultModel };
}

/**
 * OpenRouter Decisions API — Perplexity Decider V1.3 (perplexity/pplx-decider-v1.3:free)
 * Returns typed noul / choice / score evaluations instead of free text.
 */
async function decide({ state, questions, apiKey: keyOverride, model }) {
  const apiKey = keyOverride || process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OpenRouter API key is not configured. Add it in Profile -> API Keys.");
  }
  if (!state || !questions || typeof questions !== "object") {
    throw new Error("Both 'state' and 'questions' are required for OpenRouter Decisions API.");
  }

  const modelName = model || OPENROUTER_MODELS.decider;
  const response = await fetch(OPENROUTER_DECISIONS_URL, {
    method: "POST",
    headers: buildHeaders(apiKey),
    body: JSON.stringify({
      model: modelName,
      state,
      questions,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const apiErr = data?.error?.message || `HTTP ${response.status} ${response.statusText}`;
    throw new Error(`OpenRouter Decisions error: ${apiErr}`);
  }

  return {
    decisions: data,
    source: "decider",
    model: modelName,
  };
}

const defaultProvider = createOpenRouterProvider(DEFAULT_MODEL, "openrouter");
const nemotronProvider = createOpenRouterProvider(OPENROUTER_MODELS.nemotron, "nemotron");
const gemma4Provider = createOpenRouterProvider(OPENROUTER_MODELS.gemma4, "gemma4");

module.exports = {
  generate: defaultProvider.generate,
  generateStream: defaultProvider.generateStream,
  MODEL_NAME: DEFAULT_MODEL,
  OPENROUTER_MODELS,
  nemotronProvider,
  gemma4Provider,
  decide,
};
