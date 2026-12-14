// src/services/resume.service.js
const fs = require("fs/promises");
const pdf = require("pdf-parse");
const aiGateway = require("./aiGateway.service");
const { TEXT_SUMMARIZER } = require("../prompts/systemPrompts");

/**
 * Extracts text from PDF or text-based files.
 */
async function extractText(filePath, mimetype) {
  try {
    if (mimetype === "application/pdf") {
      const dataBuffer = await fs.readFile(filePath);
      const data = await pdf(dataBuffer);
      const extractedText = data.text.trim();

      if (extractedText.length < 50) {
        throw new Error(
          "PDF appears to be image-based or contains very little text. Please use a text-based PDF or paste the text directly."
        );
      }

      return extractedText;
    }

    if (mimetype.startsWith("text/") || mimetype === "application/octet-stream") {
      return await fs.readFile(filePath, "utf8");
    }

    throw new Error(`Unsupported file type: ${mimetype}`);
  } catch (error) {
    console.error("Error extracting text:", error.message);
    throw new Error(error.message || "Failed to extract text from file.");
  }
}

/**
 * Summarizes text via the Resilient AI Gateway (with BYOK + failover + telemetry).
 */
async function summarizeText(text, service = "gemini", userId = null) {
  try {
    const result = await aiGateway.generate({
      prompt: `Text to summarize:\n${String(text || "").slice(0, 20000)}`,
      systemPrompt: TEXT_SUMMARIZER,
      service,
      userId,
      endpoint: "summarize_text",
    });
    return result.text.trim();
  } catch (error) {
    console.error("Summarization error:", error.message);
    throw new Error("Failed to summarize text.");
  }
}

module.exports = { summarizeText, extractText };
