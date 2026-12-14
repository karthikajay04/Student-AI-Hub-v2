// src/middleware/upload.js
const fs = require("fs");
const path = require("path");
const multer = require("multer");

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "text/plain",
  "text/markdown",
  "application/octet-stream",
]);

const upload = multer({
  dest: path.join(__dirname, "../../uploads"),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(null, true);
    }
    return cb(new Error("Unsupported file type. Please upload a PDF, TXT, or Markdown file."));
  },
});

function safeUnlink(filePath) {
  if (!filePath) return;
  fs.unlink(filePath, (err) => {
    if (err && err.code !== "ENOENT") {
      console.warn("[Upload] Failed to remove temp upload:", err.message);
    }
  });
}

module.exports = { upload, safeUnlink, ALLOWED_MIME_TYPES };
