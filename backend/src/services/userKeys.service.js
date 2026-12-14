// src/services/userKeys.service.js
const db = require("../db");
const { encryptSecret, decryptSecret, maskSecret } = require("../utils/crypto");

const SUPPORTED_PROVIDERS = {
  gemini: {
    label: "Google Gemini",
    defaultModel: process.env.GEMINI_MODEL || "gemini-2.0-flash",
    envVar: "GEMINI_API_KEY",
    placeholder: "AIzaSy...",
    docsUrl: "https://aistudio.google.com/apikey",
  },
  cerebras: {
    label: "Cerebras Cloud",
    defaultModel: process.env.CEREBRAS_MODEL || "llama-3.3-70b",
    envVar: "CEREBRAS_API_KEY",
    placeholder: "csk-...",
    docsUrl: "https://cloud.cerebras.ai/",
  },
  openrouter: {
    label: "OpenRouter",
    defaultModel: process.env.OPENROUTER_MODEL || "meta-llama/llama-3.1-8b-instruct:free",
    envVar: "OPENROUTER_API_KEY",
    placeholder: "sk-or-v1-...",
    docsUrl: "https://openrouter.ai/keys",
  },
  llama: {
    label: "Hugging Face (Llama 3)",
    defaultModel: process.env.LLAMA_MODEL || "meta-llama/Meta-Llama-3-8B-Instruct",
    envVar: "HF_TOKEN",
    placeholder: "hf_...",
    docsUrl: "https://huggingface.co/settings/tokens",
  },
  ollama: {
    label: "Ollama (Local)",
    defaultModel: process.env.OLLAMA_MODEL || "deepseek-r1:8b",
    envVar: "OLLAMA_HOST",
    placeholder: "http://localhost:11434",
    docsUrl: "https://ollama.com/",
  },
};

// In-memory encrypted fallback per user if Postgres table isn't migrated yet
const memoryStore = new Map();

function getMemMap(userId) {
  if (!memoryStore.has(userId)) memoryStore.set(userId, new Map());
  return memoryStore.get(userId);
}

/**
 * Returns decrypted provider configs for internal server use only (NEVER send to client).
 */
async function getUserProviderConfigs(userId) {
  if (!userId) return {};
  const configs = {};

  try {
    const res = await db.query(
      `SELECT provider, encrypted_key, model_override FROM user_api_keys WHERE user_id = $1`,
      [userId]
    );
    for (const row of res.rows) {
      const secret = decryptSecret(row.encrypted_key);
      if (secret) {
        configs[row.provider] = {
          apiKey: row.provider === "ollama" ? undefined : secret,
          host: row.provider === "ollama" ? secret : undefined,
          model: row.model_override || undefined,
        };
      }
    }
    return configs;
  } catch (err) {
    const mem = getMemMap(userId);
    for (const [provider, entry] of mem.entries()) {
      const secret = decryptSecret(entry.encrypted_key);
      if (secret) {
        configs[provider] = {
          apiKey: provider === "ollama" ? undefined : secret,
          host: provider === "ollama" ? secret : undefined,
          model: entry.model_override || undefined,
        };
      }
    }
    return configs;
  }
}

/**
 * Returns safe masked key status for all 5 providers (for Profile UI).
 */
async function listUserKeyStatuses(userId) {
  const savedRows = new Map();

  try {
    const res = await db.query(
      `SELECT provider, key_hint, model_override, updated_at
       FROM user_api_keys WHERE user_id = $1`,
      [userId]
    );
    for (const r of res.rows) savedRows.set(r.provider, r);
  } catch (err) {
    const mem = getMemMap(userId);
    for (const [provider, entry] of mem.entries()) {
      savedRows.set(provider, entry);
    }
  }

  return Object.entries(SUPPORTED_PROVIDERS).map(([provider, meta]) => {
    const userEntry = savedRows.get(provider);
    const hasServerEnv = Boolean(process.env[meta.envVar]);
    return {
      provider,
      label: meta.label,
      defaultModel: meta.defaultModel,
      placeholder: meta.placeholder,
      docsUrl: meta.docsUrl,
      configured: Boolean(userEntry || hasServerEnv),
      source: userEntry ? "user" : hasServerEnv ? "server" : "none",
      keyHint: userEntry?.key_hint || "",
      modelOverride: userEntry?.model_override || "",
      updatedAt: userEntry?.updated_at || null,
    };
  });
}

async function saveUserKey({ userId, provider, apiKey, modelOverride = "" }) {
  if (!SUPPORTED_PROVIDERS[provider]) {
    throw new Error(`Unsupported provider: ${provider}`);
  }
  const cleanKey = String(apiKey || "").trim();
  const cleanModel = String(modelOverride || "").trim().slice(0, 128);
  if (!cleanKey) {
    throw new Error("API key or host URL is required.");
  }

  const encrypted = encryptSecret(cleanKey);
  const hint = maskSecret(cleanKey);

  try {
    await db.query(
      `INSERT INTO user_api_keys (user_id, provider, encrypted_key, key_hint, model_override, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (user_id, provider)
       DO UPDATE SET
         encrypted_key = EXCLUDED.encrypted_key,
         key_hint = EXCLUDED.key_hint,
         model_override = EXCLUDED.model_override,
         updated_at = NOW()`,
      [userId, provider, encrypted, hint, cleanModel]
    );
  } catch (err) {
    getMemMap(userId).set(provider, {
      provider,
      encrypted_key: encrypted,
      key_hint: hint,
      model_override: cleanModel,
      updated_at: new Date().toISOString(),
    });
  }

  return { provider, keyHint: hint, modelOverride: cleanModel, source: "user" };
}

async function deleteUserKey({ userId, provider }) {
  if (!SUPPORTED_PROVIDERS[provider]) {
    throw new Error(`Unsupported provider: ${provider}`);
  }
  try {
    await db.query(
      `DELETE FROM user_api_keys WHERE user_id = $1 AND provider = $2`,
      [userId, provider]
    );
  } catch (err) {
    getMemMap(userId).delete(provider);
  }
  return true;
}

module.exports = {
  SUPPORTED_PROVIDERS,
  getUserProviderConfigs,
  listUserKeyStatuses,
  saveUserKey,
  deleteUserKey,
};
