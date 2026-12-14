// src/controllers/rag.controller.js
const ragService = require("../services/rag.service");
const resumeService = require("../services/resume.service");
const { safeUnlink } = require("../middleware/upload");

const MAX_QUERY_CHARS = 2000;

exports.ingest = async (req, res) => {
  const filePath = req.file?.path;
  try {
    const userId = req.user.id;
    let { title, content, sourceType = "text", sourceRef = "" } = req.body;

    if (req.file) {
      content = await resumeService.extractText(filePath, req.file.mimetype);
      title = title || req.file.originalname || "Uploaded Document";
      sourceType = req.file.mimetype === "application/pdf" ? "pdf" : "text";
      sourceRef = req.file.originalname || "";
    }

    if (!content || !content.trim()) {
      return res.status(400).json({ error: "Provide text content or upload a PDF/TXT file." });
    }

    const result = await ragService.ingestDocument({
      userId,
      title,
      content,
      sourceType,
      sourceRef,
    });

    return res.status(201).json(result);
  } catch (err) {
    console.error("RAG ingest error:", err.message);
    return res.status(500).json({ error: err.message || "Failed to ingest document." });
  } finally {
    safeUnlink(filePath);
  }
};

exports.query = async (req, res) => {
  try {
    const userId = req.user.id;
    const { query, topK = 5, documentId = null, service = "gemini" } = req.body || {};
    const cleanQuery = String(query || "").trim();

    if (!cleanQuery) {
      return res.status(400).json({ error: "Query is required." });
    }
    if (cleanQuery.length > MAX_QUERY_CHARS) {
      return res.status(400).json({
        error: `Query exceeds maximum length (${MAX_QUERY_CHARS} characters).`,
      });
    }

    const result = await ragService.queryKnowledgeBase({
      userId,
      query: cleanQuery,
      topK: Math.min(Math.max(Number(topK) || 5, 1), 10),
      documentId: documentId || null,
      service,
    });

    return res.status(200).json(result);
  } catch (err) {
    console.error("RAG query error:", err.message);
    return res.status(502).json({ error: err.message || "Failed to query Knowledge Base." });
  }
};

exports.list = async (req, res) => {
  try {
    const documents = await ragService.listDocuments(req.user.id);
    return res.status(200).json({ documents });
  } catch (err) {
    console.error("RAG list error:", err.message);
    return res.status(500).json({ error: "Failed to list Knowledge Base documents." });
  }
};

exports.remove = async (req, res) => {
  try {
    const deleted = await ragService.deleteDocument(req.user.id, req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Document not found." });
    }
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error("RAG delete error:", err.message);
    return res.status(500).json({ error: "Failed to delete document." });
  }
};

exports.flashcards = async (req, res) => {
  try {
    const { topic = "", rawText = "", service = "gemini" } = req.body || {};
    const result = await ragService.generateFlashcardsAndQuiz({
      userId: req.user.id,
      topic,
      rawText,
      service,
    });
    return res.status(200).json(result);
  } catch (err) {
    console.error("RAG flashcards error:", err.message);
    return res.status(400).json({ error: err.message || "Failed to generate flashcards." });
  }
};
