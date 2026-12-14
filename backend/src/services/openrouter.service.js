// src/services/openrouter.service.js
const DEFAULT_MODEL =
  process.env.OPENROUTER_MODEL || "meta-llama/llama-3.1-8b-instruct:free";

function cleanAIResponse(text = "") {
  return text
    .replace(/<\/?s>/gi, "")
    .replace(/\[OUT\]|\[\/OUT\]/gi, "")
    .replace(/\[INST\]|\[\/INST\]/gi, "")
    .replace(/<\|.*?\|>/g, "")
    .trim();
}

async function generate(prompt, systemPrompt, opts = {}) {
  const apiKey = opts.apiKey || process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OpenRouter API key is not configured. Add it in Profile -> API Keys.");
  }

  const modelName = opts.model || DEFAULT_MODEL;
  const messages = [];
  if (systemPrompt) {
    messages.push({ role: "system", content: systemPrompt });
  }
  messages.push({ role: "user", content: prompt });

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.FRONTEND_URL || "http://localhost:5173",
      "X-Title": "Student AI Hub",
    },
    body: JSON.stringify({
      model: modelName,
      messages,
      max_tokens: 2048,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const apiErr = data?.error?.message || `HTTP ${response.status} ${response.statusText}`;
    throw new Error(`OpenRouter error: ${apiErr}`);
  }

  if (!data?.choices?.length) {
    throw new Error("No response choices returned from OpenRouter.");
  }

  const rawText = data.choices[0].message?.content || "";
  return {
    text: cleanAIResponse(rawText),
    source: "openrouter",
    model: modelName,
  };
}

module.exports = { generate, MODEL_NAME: DEFAULT_MODEL };
