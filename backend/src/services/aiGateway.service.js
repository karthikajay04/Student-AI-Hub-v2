// src/services/aiGateway.service.js
const crypto = require("crypto");
const geminiService = require("./gemini.service");
const openrouterService = require("./openrouter.service");
const ollamaService = require("./ollama.service");
const { logTelemetry } = require("./telemetry.service");
const { getUserProviderConfigs } = require("./userKeys.service");

const PROVIDERS = {
  gemini: geminiService,
  openrouter: openrouterService,
  nemotron: openrouterService.nemotronProvider,
  gemma4: openrouterService.gemma4Provider,
  ollama: ollamaService,
};

const OPENROUTER_FAMILY = new Set(["openrouter", "nemotron", "gemma4"]);
const DEFAULT_FALLBACK_ORDER = ["nemotron", "openrouter", "gemini", "gemma4", "ollama"];
const PROVIDER_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 25000);

// ----------------- Circuit Breaker State -----------------
const FAILURE_THRESHOLD = 3;
const COOLDOWN_MS = 60 * 1000; // 60s cooldown when tripped
const circuitState = Object.fromEntries(
  Object.keys(PROVIDERS).map((name) => [
    name,
    { failures: 0, openUntil: 0, lastError: null },
  ])
);

function isCircuitOpen(provider) {
  const state = circuitState[provider];
  if (!state) return false;
  if (state.openUntil > Date.now()) return true;
  if (state.openUntil > 0 && state.openUntil <= Date.now()) {
    // Half-open reset after cooldown
    state.failures = 0;
    state.openUntil = 0;
  }
  return false;
}

function recordSuccess(provider) {
  const state = circuitState[provider];
  if (!state) return;
  state.failures = 0;
  state.openUntil = 0;
  state.lastError = null;
}

function recordFailure(provider, errMsg) {
  const state = circuitState[provider];
  if (!state) return;
  state.failures += 1;
  state.lastError = errMsg;
  if (state.failures >= FAILURE_THRESHOLD) {
    state.openUntil = Date.now() + COOLDOWN_MS;
    console.warn(`[AI Gateway] Circuit OPEN for "${provider}" for ${COOLDOWN_MS / 1000}s`);
  }
}

function getEffectiveProviderOpts(provider, userConfigs = {}) {
  if (OPENROUTER_FAMILY.has(provider)) {
    const orCfg = userConfigs?.openrouter || {};
    // Only apply user's custom OpenRouter model override to the generic "openrouter" slot,
    // so explicitly choosing "nemotron" or "gemma4" always hits that specific free model.
    return {
      apiKey: orCfg.apiKey,
      model: provider === "openrouter" ? orCfg.model : undefined,
    };
  }
  return userConfigs?.[provider] || {};
}

function isProviderConfigured(provider, userConfigs = {}) {
  const effective = getEffectiveProviderOpts(provider, userConfigs);
  if (effective?.apiKey || effective?.host) {
    return true;
  }
  switch (provider) {
    case "gemini":
      return Boolean(process.env.GEMINI_API_KEY);
    case "openrouter":
    case "nemotron":
    case "gemma4":
      return Boolean(process.env.OPENROUTER_API_KEY);
    case "ollama":
      return Boolean(process.env.OLLAMA_HOST || process.env.NODE_ENV !== "production");
    default:
      return false;
  }
}

// ----------------- In-Memory LRU Response Cache -----------------
const CACHE_MAX_ENTRIES = 200;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const responseCache = new Map();
const cacheStats = { hits: 0, misses: 0 };

function isUserAuthError(errMsg = "") {
  const msg = String(errMsg).toLowerCase();
  return (
    msg.includes("401") ||
    msg.includes("403") ||
    msg.includes("invalid api key") ||
    msg.includes("api_key_invalid") ||
    msg.includes("unauthorized") ||
    msg.includes("authentication")
  );
}

function makeCacheKey(userId, provider, modelOverride, systemPrompt, prompt) {
  return crypto
    .createHash("sha256")
    .update(`${userId || "anon"}::${provider}::${modelOverride || ""}::${systemPrompt || ""}::${prompt}`)
    .digest("hex");
}

function getCached(key) {
  const entry = responseCache.get(key);
  if (!entry) {
    cacheStats.misses += 1;
    return null;
  }
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    cacheStats.misses += 1;
    return null;
  }
  // Refresh LRU order
  responseCache.delete(key);
  responseCache.set(key, entry);
  cacheStats.hits += 1;
  return entry.value;
}

function setCached(key, value) {
  if (responseCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    responseCache.delete(oldestKey);
  }
  responseCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function buildProviderChain(preferred, userConfigs = {}) {
  const primary = PROVIDERS[preferred] ? preferred : "nemotron";
  const ordered = [primary, ...DEFAULT_FALLBACK_ORDER.filter((p) => p !== primary)];
  // Prioritize configured providers (user BYOK or server .env) whose circuit is closed
  const ready = ordered.filter(
    (p) => !isCircuitOpen(p) && isProviderConfigured(p, userConfigs)
  );
  if (ready.length > 0) return ready;
  return [primary];
}

/**
 * Resilient multi-provider generation with LRU cache, circuit breaker, automatic failover, and telemetry.
 */
async function generate({
  prompt,
  systemPrompt = "",
  service = "nemotron",
  userId = null,
  endpoint = "generate",
  useCache = true,
}) {
  if (!prompt || !String(prompt).trim()) {
    throw new Error("Prompt is required.");
  }

  const requestedProvider = PROVIDERS[service] ? service : "nemotron";
  const startedAt = Date.now();
  const userConfigs = userId ? await getUserProviderConfigs(userId) : {};
  const requestedModel = userConfigs?.[requestedProvider]?.modelOverride || "";
  const cacheKey = makeCacheKey(userId, requestedProvider, requestedModel, systemPrompt, prompt);

  if (useCache) {
    const cached = getCached(cacheKey);
    if (cached) {
      const latencyMs = Date.now() - startedAt;
      logTelemetry({
        userId,
        endpoint,
        requestedProvider,
        actualProvider: cached.source,
        fallbackUsed: cached.source !== requestedProvider,
        cacheHit: true,
        status: "success",
        latencyMs,
        promptChars: prompt.length,
        responseChars: (cached.text || "").length,
      });

      return {
        ...cached,
        meta: {
          requestedProvider,
          actualProvider: cached.source,
          fallbackUsed: cached.source !== requestedProvider,
          cacheHit: true,
          latencyMs,
        },
      };
    }
  }

  const chain = buildProviderChain(requestedProvider, userConfigs);
  const errors = [];

  for (const providerName of chain) {
    const provider = PROVIDERS[providerName];
    const providerOpts = getEffectiveProviderOpts(providerName, userConfigs);
    try {
      const result = await withTimeout(
        provider.generate(prompt, systemPrompt, providerOpts),
        PROVIDER_TIMEOUT_MS,
        providerName
      );

      if (!result || !result.text) {
        throw new Error(`Empty response from ${providerName}`);
      }

      recordSuccess(providerName);
      const latencyMs = Date.now() - startedAt;
      const fallbackUsed = providerName !== requestedProvider;

      if (useCache) {
        setCached(cacheKey, result);
      }

      logTelemetry({
        userId,
        endpoint,
        requestedProvider,
        actualProvider: providerName,
        fallbackUsed,
        cacheHit: false,
        status: "success",
        latencyMs,
        promptChars: prompt.length,
        responseChars: result.text.length,
      });

      return {
        ...result,
        meta: {
          requestedProvider,
          actualProvider: providerName,
          fallbackUsed,
          cacheHit: false,
          latencyMs,
          attemptedProviders: chain.slice(0, chain.indexOf(providerName) + 1),
        },
      };
    } catch (err) {
      // Do not trip the global circuit breaker when a single user's BYOK key fails auth (401/403)
      const isUserKey = Boolean(providerOpts?.apiKey);
      if (!(isUserKey && isUserAuthError(err.message))) {
        recordFailure(providerName, err.message);
      }
      errors.push(`${providerName}: ${err.message}`);
      console.warn(`[AI Gateway] Provider "${providerName}" failed -> trying next. Reason: ${err.message}`);
    }
  }

  const latencyMs = Date.now() - startedAt;
  const combinedError = `All AI providers failed (${errors.join(" | ")})`;

  logTelemetry({
    userId,
    endpoint,
    requestedProvider,
    actualProvider: requestedProvider,
    fallbackUsed: chain.length > 1,
    cacheHit: false,
    status: "error",
    latencyMs,
    promptChars: prompt.length,
    responseChars: 0,
    errorMessage: combinedError,
  });

  throw new Error(combinedError);
}

/**
 * Streaming generation with automatic provider failover and TTFT tracking.
 * Yields `{ type: 'token', token }` chunks and returns final metadata.
 */
async function* generateStream({
  prompt,
  systemPrompt = "",
  service = "nemotron",
  userId = null,
  endpoint = "generate_stream",
}) {
  if (!prompt || !String(prompt).trim()) {
    throw new Error("Prompt is required.");
  }

  const requestedProvider = PROVIDERS[service] ? service : "nemotron";
  const startedAt = Date.now();
  const userConfigs = userId ? await getUserProviderConfigs(userId) : {};
  const chain = buildProviderChain(requestedProvider, userConfigs);
  const errors = [];

  for (const providerName of chain) {
    const provider = PROVIDERS[providerName];
    const providerOpts = getEffectiveProviderOpts(providerName, userConfigs);
    let fullText = "";
    let ttftMs = null;

    try {
      if (typeof provider.generateStream === "function") {
        for await (const chunk of provider.generateStream(prompt, systemPrompt, providerOpts)) {
          if (ttftMs === null) {
            ttftMs = Date.now() - startedAt;
          }
          fullText += chunk;
          yield { type: "token", token: chunk, provider: providerName };
        }
      } else {
        // Graceful fallback for non-streaming providers
        const res = await withTimeout(
          provider.generate(prompt, systemPrompt, providerOpts),
          PROVIDER_TIMEOUT_MS,
          providerName
        );
        ttftMs = Date.now() - startedAt;
        fullText = res.text || "";
        // Emit in small chunks so the UI still streams smoothly
        const words = fullText.split(/(\s+)/);
        for (const word of words) {
          if (word) yield { type: "token", token: word, provider: providerName };
        }
      }

      if (!fullText) {
        throw new Error(`Empty stream from ${providerName}`);
      }

      recordSuccess(providerName);
      const latencyMs = Date.now() - startedAt;
      const fallbackUsed = providerName !== requestedProvider;

      logTelemetry({
        userId,
        endpoint,
        requestedProvider,
        actualProvider: providerName,
        fallbackUsed,
        cacheHit: false,
        status: "success",
        latencyMs,
        ttftMs,
        promptChars: prompt.length,
        responseChars: fullText.length,
      });

      yield {
        type: "done",
        meta: {
          requestedProvider,
          actualProvider: providerName,
          fallbackUsed,
          latencyMs,
          ttftMs,
        },
      };
      return;
    } catch (err) {
      const isUserKey = Boolean(providerOpts?.apiKey);
      if (!(isUserKey && isUserAuthError(err.message))) {
        recordFailure(providerName, err.message);
      }
      errors.push(`${providerName}: ${err.message}`);
      // Only fail over if we haven't already streamed tokens to the client
      if (fullText.length > 0) {
        throw err;
      }
      console.warn(`[AI Gateway Stream] Provider "${providerName}" failed -> trying next. Reason: ${err.message}`);
    }
  }

  const latencyMs = Date.now() - startedAt;
  const combinedError = `All streaming providers failed (${errors.join(" | ")})`;

  logTelemetry({
    userId,
    endpoint,
    requestedProvider,
    actualProvider: requestedProvider,
    fallbackUsed: chain.length > 1,
    cacheHit: false,
    status: "error",
    latencyMs,
    promptChars: prompt.length,
    responseChars: 0,
    errorMessage: combinedError,
  });

  throw new Error(combinedError);
}

async function getGatewayHealth(userId = null) {
  const userConfigs = userId ? await getUserProviderConfigs(userId) : {};
  const totalCacheLookups = cacheStats.hits + cacheStats.misses;
  return {
    providers: Object.keys(PROVIDERS).map((name) => ({
      name,
      configured: isProviderConfigured(name, userConfigs),
      circuit: isCircuitOpen(name) ? "open" : "closed",
      failures: circuitState[name].failures,
      lastError: circuitState[name].lastError,
      supportsNativeStream: typeof PROVIDERS[name].generateStream === "function",
    })),
    cache: {
      size: responseCache.size,
      maxEntries: CACHE_MAX_ENTRIES,
      hits: cacheStats.hits,
      misses: cacheStats.misses,
      hitRate: totalCacheLookups
        ? Number(((cacheStats.hits / totalCacheLookups) * 100).toFixed(1))
        : 0,
    },
  };
}

module.exports = { generate, generateStream, getGatewayHealth };
