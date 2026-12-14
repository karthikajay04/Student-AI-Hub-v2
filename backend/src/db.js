const { Pool } = require("pg");
require("dotenv").config();

const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.PG_POOL_MAX || 20),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  ssl:
    process.env.NODE_ENV === "production"
      ? { rejectUnauthorized: false }
      : false,
});

// Confirm DB connectivity on startup (skipped during offline evals)
if (process.env.SKIP_DB_STARTUP_PROBE !== "1") {
  db.query("SELECT 1")
    .then(() => console.log("✅ Connected to PostgreSQL"))
    .catch((err) => console.error("❌ PostgreSQL Connection Error:", err.message));
}

db.on("error", (err) => {
  console.error("⚠️ Unexpected PostgreSQL pool error:", err.message);
});

module.exports = db;
