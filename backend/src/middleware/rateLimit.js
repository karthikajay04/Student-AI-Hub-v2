const rateLimit = require("express-rate-limit");

// Global API limiter (generous for normal browsing)
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." },
});

// Strict limiter for auth endpoints (brute-force protection)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts. Please try again in 15 minutes." },
});

// Per-user / per-IP limiter for expensive AI generation & RAG endpoints
const aiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.user?.id ? `user:${req.user.id}` : "anon"),
  validate: { keyGeneratorIpFallback: false },
  message: { error: "AI rate limit reached (20 requests/min). Please wait a moment." },
});

module.exports = { globalLimiter, authLimiter, aiLimiter };
