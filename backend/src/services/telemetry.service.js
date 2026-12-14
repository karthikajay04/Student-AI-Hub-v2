// src/services/telemetry.service.js
const db = require("../db");

// Rolling in-memory ring buffer so telemetry works even if Postgres is temporarily unreachable
const RECENT_LIMIT = 100;
const recentBuffer = [];

/**
 * Records an AI Gateway invocation to Postgres (non-blocking) and memory buffer.
 */
async function logTelemetry(event) {
  const record = {
    user_id: event.userId || null,
    endpoint: event.endpoint || "generate",
    requested_provider: event.requestedProvider || "unknown",
    actual_provider: event.actualProvider || event.requestedProvider || "unknown",
    fallback_used: Boolean(event.fallbackUsed),
    cache_hit: Boolean(event.cacheHit),
    status: event.status || "success",
    latency_ms: Math.max(0, Math.round(event.latencyMs || 0)),
    ttft_ms: event.ttftMs != null ? Math.max(0, Math.round(event.ttftMs)) : null,
    prompt_chars: event.promptChars || 0,
    response_chars: event.responseChars || 0,
    error_message: event.errorMessage ? String(event.errorMessage).slice(0, 500) : null,
    created_at: new Date().toISOString(),
  };

  recentBuffer.unshift(record);
  if (recentBuffer.length > RECENT_LIMIT) {
    recentBuffer.pop();
  }

  try {
    await db.query(
      `INSERT INTO ai_telemetry (
         user_id, endpoint, requested_provider, actual_provider,
         fallback_used, cache_hit, status, latency_ms, ttft_ms,
         prompt_chars, response_chars, error_message
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        record.user_id,
        record.endpoint,
        record.requested_provider,
        record.actual_provider,
        record.fallback_used,
        record.cache_hit,
        record.status,
        record.latency_ms,
        record.ttft_ms,
        record.prompt_chars,
        record.response_chars,
        record.error_message,
      ]
    );
  } catch (err) {
    // Non-fatal: never break user requests because of telemetry persistence
    console.warn("[Telemetry] DB insert skipped:", err.message);
  }
}

/**
 * Computes aggregated AI Gateway metrics strictly scoped to the authenticated user.
 */
async function getTelemetrySummary(userId = null) {
  try {
    const whereClause = userId ? "WHERE user_id = $1" : "";
    const params = userId ? [userId] : [];

    const [overviewRes, providersRes, recentRes] = await Promise.all([
      db.query(
        `SELECT
          COUNT(*)::int AS total_requests,
          COUNT(*) FILTER (WHERE status = 'success')::int AS success_count,
          COUNT(*) FILTER (WHERE status = 'error')::int AS error_count,
          COUNT(*) FILTER (WHERE cache_hit = TRUE)::int AS cache_hits,
          COUNT(*) FILTER (WHERE fallback_used = TRUE)::int AS fallback_count,
          COALESCE(ROUND(AVG(latency_ms))::int, 0) AS avg_latency_ms,
          COALESCE(ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY latency_ms))::int, 0) AS p95_latency_ms,
          COALESCE(ROUND(AVG(ttft_ms) FILTER (WHERE ttft_ms IS NOT NULL))::int, 0) AS avg_ttft_ms
        FROM ai_telemetry
        ${whereClause}`,
        params
      ),
      db.query(
        `SELECT
          actual_provider AS provider,
          COUNT(*)::int AS requests,
          COUNT(*) FILTER (WHERE status = 'error')::int AS errors,
          COALESCE(ROUND(AVG(latency_ms))::int, 0) AS avg_latency_ms
        FROM ai_telemetry
        ${whereClause}
        GROUP BY actual_provider
        ORDER BY requests DESC`,
        params
      ),
      db.query(
        `SELECT
          id, endpoint, requested_provider, actual_provider,
          fallback_used, cache_hit, status, latency_ms, ttft_ms,
          prompt_chars, response_chars, error_message, created_at
        FROM ai_telemetry
        ${whereClause}
        ORDER BY created_at DESC
        LIMIT 25`,
        params
      ),
    ]);

    const ov = overviewRes.rows[0];
    const total = ov.total_requests || 0;

    return {
      source: "postgres",
      overview: {
        totalRequests: total,
        successRate: total ? Number(((ov.success_count / total) * 100).toFixed(1)) : 100,
        cacheHitRate: total ? Number(((ov.cache_hits / total) * 100).toFixed(1)) : 0,
        fallbackRate: total ? Number(((ov.fallback_count / total) * 100).toFixed(1)) : 0,
        avgLatencyMs: ov.avg_latency_ms,
        p95LatencyMs: ov.p95_latency_ms,
        avgTtftMs: ov.avg_ttft_ms,
        errorCount: ov.error_count,
      },
      providers: providersRes.rows,
      recent: recentRes.rows,
    };
  } catch (err) {
    // Fallback to in-memory ring buffer scoped strictly to this user
    const scoped = userId
      ? recentBuffer.filter((r) => String(r.user_id) === String(userId))
      : recentBuffer;
    const total = scoped.length;
    const successes = scoped.filter((r) => r.status === "success").length;
    const cacheHits = scoped.filter((r) => r.cache_hit).length;
    const fallbacks = scoped.filter((r) => r.fallback_used).length;
    const latencies = scoped.map((r) => r.latency_ms).sort((a, b) => a - b);
    const avgLatencyMs = total
      ? Math.round(latencies.reduce((a, b) => a + b, 0) / total)
      : 0;
    const p95LatencyMs = total
      ? latencies[Math.min(total - 1, Math.floor(total * 0.95))]
      : 0;
    const ttfts = scoped.map((r) => r.ttft_ms).filter((v) => v != null);
    const avgTtftMs = ttfts.length
      ? Math.round(ttfts.reduce((a, b) => a + b, 0) / ttfts.length)
      : 0;

    const providerMap = new Map();
    for (const r of scoped) {
      const entry = providerMap.get(r.actual_provider) || {
        provider: r.actual_provider,
        requests: 0,
        errors: 0,
        totalLatency: 0,
      };
      entry.requests += 1;
      if (r.status === "error") entry.errors += 1;
      entry.totalLatency += r.latency_ms;
      providerMap.set(r.actual_provider, entry);
    }

    const providers = Array.from(providerMap.values()).map((p) => ({
      provider: p.provider,
      requests: p.requests,
      errors: p.errors,
      avg_latency_ms: Math.round(p.totalLatency / p.requests),
    }));

    return {
      source: "memory",
      overview: {
        totalRequests: total,
        successRate: total ? Number(((successes / total) * 100).toFixed(1)) : 100,
        cacheHitRate: total ? Number(((cacheHits / total) * 100).toFixed(1)) : 0,
        fallbackRate: total ? Number(((fallbacks / total) * 100).toFixed(1)) : 0,
        avgLatencyMs,
        p95LatencyMs,
        avgTtftMs,
        errorCount: total - successes,
      },
      providers,
      recent: scoped.slice(0, 25),
    };
  }
}

module.exports = { logTelemetry, getTelemetrySummary };
