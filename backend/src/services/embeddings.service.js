// src/services/embeddings.service.js
const { GoogleGenerativeAI } = require("@google/generative-ai");
const { Ollama } = require("ollama");

const EMBEDDING_DIM = 768;
const GEMINI_EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || "text-embedding-004";
const OLLAMA_EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text";

/**
 * Normalizes a vector to unit L2 length for cosine similarity.
 */
function normalizeVector(vec) {
  let norm = 0;
  for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  return vec.map((v) => v / norm);
}

/**
 * Deterministic 768-dim local hashing fallback (feature hashing over word + char n-grams).
 * Keeps RAG ingestion/evals functional even when no external embedding key is configured.
 */
function localHashEmbedding(text) {
  const vec = new Array(EMBEDDING_DIM).fill(0);
  const tokens = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);

  for (const token of tokens) {
    let h1 = 2166136261;
    for (let i = 0; i < token.length; i++) {
      h1 ^= token.charCodeAt(i);
      h1 = Math.imul(h1, 16777619);
    }
    const idx = Math.abs(h1) % EMBEDDING_DIM;
    const sign = (h1 & 1) === 0 ? 1 : -1;
    vec[idx] += sign;
  }

  return normalizeVector(vec);
}

/**
 * Adjusts vector dimensionality cleanly to match schema vector(768).
 */
function fitDimension(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return new Array(EMBEDDING_DIM).fill(0);
  if (raw.length === EMBEDDING_DIM) return normalizeVector(raw);
  const out = new Array(EMBEDDING_DIM).fill(0);
  for (let i = 0; i < raw.length; i++) {
    out[i % EMBEDDING_DIM] += raw[i];
  }
  return normalizeVector(out);
}

/**
 * Generates a 768-dim embedding with automatic provider fallback:
 * Gemini (text-embedding-004) -> Ollama (nomic-embed-text) -> Deterministic Local Fallback
 */
async function embedText(text) {
  const cleaned = String(text || "").trim().slice(0, 8000);
  if (!cleaned) {
    return { vector: new Array(EMBEDDING_DIM).fill(0), provider: "empty" };
  }

  // 1. Try Gemini Embeddings
  if (process.env.GEMINI_API_KEY) {
    try {
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: GEMINI_EMBED_MODEL });
      const res = await model.embedContent(cleaned);
      if (res?.embedding?.values?.length) {
        return { vector: fitDimension(res.embedding.values), provider: "gemini" };
      }
    } catch (err) {
      console.warn("[Embeddings] Gemini embed failed, trying fallback:", err.message);
    }
  }

  // 2. Try Local Ollama Embeddings
  if (process.env.OLLAMA_HOST || process.env.NODE_ENV !== "production") {
    try {
      const ollama = new Ollama({ host: process.env.OLLAMA_HOST || "http://localhost:11434" });
      const res = await ollama.embeddings({ model: OLLAMA_EMBED_MODEL, prompt: cleaned });
      if (res?.embedding?.length) {
        return { vector: fitDimension(res.embedding), provider: "ollama" };
      }
    } catch (err) {
      // Quietly fall through to deterministic hash fallback if Ollama isn't running
    }
  }

  // 3. Deterministic Local Hash Fallback
  return { vector: localHashEmbedding(cleaned), provider: "local-hash-fallback" };
}

function toPgVector(vec) {
  return `[${vec.map((n) => Number(n).toFixed(6)).join(",")}]`;
}

module.exports = { embedText, toPgVector, EMBEDDING_DIM };
