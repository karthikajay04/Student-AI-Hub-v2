// src/services/llama.service.js
const OpenAI = require("openai");

const DEFAULT_MODEL =
  process.env.LLAMA_MODEL || "meta-llama/Meta-Llama-3-8B-Instruct";

function getClient(apiKey) {
  const key = apiKey || process.env.HF_TOKEN;
  if (!key) {
    throw new Error("Hugging Face token (HF_TOKEN) is not configured. Add it in Profile -> API Keys.");
  }
  return new OpenAI({
    baseURL: "https://router.huggingface.co/v1",
    apiKey: key,
  });
}

async function generate(prompt, systemPrompt, opts = {}) {
  const modelName = opts.model || DEFAULT_MODEL;
  const client = getClient(opts.apiKey);
  const messages = [];
  if (systemPrompt) {
    messages.push({ role: "system", content: systemPrompt });
  }
  messages.push({ role: "user", content: prompt });

  const chatCompletion = await client.chat.completions.create({
    model: modelName,
    messages,
  });

  const text = chatCompletion.choices?.[0]?.message?.content || "";

  return {
    text,
    source: "llama",
    model: modelName,
  };
}

module.exports = { generate, MODEL_NAME: DEFAULT_MODEL };
