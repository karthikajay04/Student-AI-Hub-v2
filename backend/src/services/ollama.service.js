// src/services/ollama.service.js
const { Ollama } = require("ollama");

const DEFAULT_HOST = process.env.OLLAMA_HOST || "http://localhost:11434";
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || "deepseek-r1:8b";

function getClient(host) {
  return new Ollama({ host: host || DEFAULT_HOST });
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
  const ollama = getClient(opts.host);
  const chatCompletion = await ollama.chat({
    model: modelName,
    messages: buildMessages(prompt, systemPrompt),
    stream: false,
  });

  return {
    text: chatCompletion.message?.content || "",
    source: "ollama",
    model: modelName,
  };
}

async function* generateStream(prompt, systemPrompt, opts = {}) {
  const modelName = opts.model || DEFAULT_MODEL;
  const ollama = getClient(opts.host);
  const stream = await ollama.chat({
    model: modelName,
    messages: buildMessages(prompt, systemPrompt),
    stream: true,
  });

  for await (const part of stream) {
    const token = part?.message?.content;
    if (token) {
      yield token;
    }
  }
}

module.exports = { generate, generateStream, MODEL_NAME: DEFAULT_MODEL };
