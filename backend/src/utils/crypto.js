// src/utils/crypto.js
const crypto = require("crypto");

const ALGO = "aes-256-gcm";
const IV_LENGTH = 12;

function getMasterKey() {
  const secret =
    process.env.KEY_ENCRYPTION_SECRET ||
    process.env.JWT_SECRET ||
    "student_ai_hub_fallback_key_change_me";
  return crypto.scryptSync(secret, "student-ai-hub-byok-salt", 32);
}

function encryptSecret(plaintext) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGO, getMasterKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(String(plaintext), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

function decryptSecret(payload) {
  if (!payload || typeof payload !== "string") return "";
  const parts = payload.split(":");
  if (parts.length !== 3) return "";
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    ALGO,
    getMasterKey(),
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

function maskSecret(raw = "") {
  const str = String(raw).trim();
  if (!str) return "";
  if (str.startsWith("http://") || str.startsWith("https://")) {
    return str; // Ollama host URL is not a secret token
  }
  if (str.length <= 8) return "••••••••";
  return `${str.slice(0, 4)}••••${str.slice(-4)}`;
}

module.exports = { encryptSecret, decryptSecret, maskSecret };
