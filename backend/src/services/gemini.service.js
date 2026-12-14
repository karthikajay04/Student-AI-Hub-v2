// src/services/gemini.service.js
const { GoogleGenerativeAI } = require("@google/generative-ai");

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

function getClient(apiKey) {
  const key = apiKey || process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("Gemini API key is not configured. Add it in Profile -> API Keys.");
  }
  return new GoogleGenerativeAI(key);
}

async function generate(prompt, systemPrompt, opts = {}) {
  const modelName = opts.model || DEFAULT_MODEL;
  const genAI = getClient(opts.apiKey);
  const model = genAI.getGenerativeModel({
    model: modelName,
    systemInstruction: systemPrompt || undefined,
  });

  const result = await model.generateContent(prompt);
  const text = result.response.text();

  return {
    text,
    source: "gemini",
    model: modelName,
  };
}

async function* generateStream(prompt, systemPrompt, opts = {}) {
  const modelName = opts.model || DEFAULT_MODEL;
  const genAI = getClient(opts.apiKey);
  const model = genAI.getGenerativeModel({
    model: modelName,
    systemInstruction: systemPrompt || undefined,
  });

  const streamResult = await model.generateContentStream(prompt);
  for await (const chunk of streamResult.stream) {
    const chunkText = chunk.text();
    if (chunkText) {
      yield chunkText;
    }
  }
}

module.exports = { generate, generateStream, MODEL_NAME: DEFAULT_MODEL };
