// src/services/cerebras.service.js
const Cerebras = require("@cerebras/cerebras_cloud_sdk");

const DEFAULT_MODEL = process.env.CEREBRAS_MODEL || "llama-3.3-70b";

function getClient(apiKey) {
  const key = apiKey || process.env.CEREBRAS_API_KEY;
  if (!key) {
    throw new Error("Cerebras API key is not configured. Add it in Profile -> API Keys.");
  }
  return new Cerebras({ apiKey: key });
}

function buildMessages(prompt, systemPrompt) {
  const messages = [];
  if (systemPrompt) {
    messages.push({ role: "system", content: systemPrompt });
  }
  messages.push({ role: "user", content: prompt });
  return messages;
}

async function generate(prompt, systemPrompt, opts = {}) {
  const modelName = opts.model || DEFAULT_MODEL;
  const cerebras = getClient(opts.apiKey);
  const completion = await cerebras.chat.completions.create({
    model: modelName,
    messages: buildMessages(prompt, systemPrompt),
    stream: false,
    max_completion_tokens: 4096,
    temperature: 0.6,
    top_p: 0.95,
  });

  const text =
    completion?.choices?.[0]?.message?.content?.trim() ||
    completion?.choices?.[0]?.delta?.content?.trim() ||
    "";

  return {
    text,
    source: "cerebras",
    model: modelName,
  };
}

async function* generateStream(prompt, systemPrompt, opts = {}) {
  const modelName = opts.model || DEFAULT_MODEL;
  const cerebras = getClient(opts.apiKey);
  const stream = await cerebras.chat.completions.create({
    model: modelName,
    messages: buildMessages(prompt, systemPrompt),
    stream: true,
    max_completion_tokens: 4096,
    temperature: 0.6,
    top_p: 0.95,
  });

  for await (const chunk of stream) {
    const delta = chunk?.choices?.[0]?.delta?.content;
    if (delta) {
      yield delta;
    }
  }
}

module.exports = { generate, generateStream, MODEL_NAME: DEFAULT_MODEL };
