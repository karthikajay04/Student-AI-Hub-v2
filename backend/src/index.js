// src/index.js
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const db = require("./db");
const apiRoutes = require("./routes/api.routes");
const { globalLimiter } = require("./middleware/rateLimit");
const { initSocketServer } = require("./realtime/socketServer");

const app = express();

// Trust proxy when deployed behind Render / Nginx / Cloudflare
app.set("trust proxy", 1);

// ----------------- Security & Core Middleware -----------------
app.use(helmet());

const normalizeOrigin = (val) => {
  const trimmed = String(val || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return trimmed.includes(".") ? `https://${trimmed}` : `https://${trimmed}.onrender.com`;
};

const allowedOrigins = Array.from(
  new Set(
    [
      ...(
        process.env.ALLOWED_ORIGINS ||
        "http://localhost:5173,https://frontend-k5qm.onrender.com"
      ).split(","),
      process.env.FRONTEND_HOST,
    ]
      .map(normalizeOrigin)
      .filter(Boolean)
  )
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server / curl / same-origin requests with no Origin header
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

// ----------------- Health Check -----------------
app.get("/health", async (req, res) => {
  try {
    await db.query("SELECT 1");
    res.status(200).json({ status: "ok", db: "connected", timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(200).json({ status: "ok", db: "in-memory-fallback", timestamp: new Date().toISOString() });
  }
});

// ------------------ API Routes ------------------
app.use("/api", globalLimiter, apiRoutes);

// ----------------- Global Error Handler -----------------
app.use((err, req, res, next) => {
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: "Uploaded file is too large (max 10MB)." });
  }
  if (err.message && err.message.startsWith("CORS blocked")) {
    return res.status(403).json({ error: err.message });
  }
  console.error("Unhandled server error:", err.message);
  return res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});

// ----------------- Server Start & Graceful Shutdown -----------------
const PORT = process.env.PORT || 5001;
const server = app.listen(PORT, () => {
  console.log(`🔥 Server running on port ${PORT}`);
});

initSocketServer(server, allowedOrigins);

const shutdown = (signal) => {
  console.log(`\nReceived ${signal}. Closing HTTP server and PostgreSQL pool...`);
  server.close(() => {
    db.end().finally(() => process.exit(0));
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
