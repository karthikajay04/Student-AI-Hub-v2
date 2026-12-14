// src/controllers/resume.controller.js
const resumeService = require("../services/resume.service");
const ragService = require("../services/rag.service");
const {
  generateStructuredJSON,
  validateResumeAnalysis,
} = require("../utils/structuredOutput");
const { buildResumeAtsPrompt } = require("../prompts/systemPrompts");
const { safeUnlink } = require("../middleware/upload");

const handleTextSummarization = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded." });
  }

  const filePath = req.file.path;

  try {
    const service = req.body.service || "openrouter";
    const indexToKnowledgeBase = req.body.indexToKnowledgeBase !== "false";
    const text = await resumeService.extractText(filePath, req.file.mimetype);
    const summary = await resumeService.summarizeText(text, service, req.user?.id || null);

    let ragIndexed = null;
    if (indexToKnowledgeBase && req.user?.id && text?.trim()) {
      try {
        const ingested = await ragService.ingestDocument({
          userId: req.user.id,
          title: req.file.originalname || "Uploaded Document",
          content: text,
          sourceType: req.file.mimetype === "application/pdf" ? "pdf" : "text",
          sourceRef: req.file.originalname || "",
          summary,
        });
        ragIndexed = {
          documentId: ingested.document.id,
          chunksIndexed: ingested.chunksIndexed,
        };
      } catch (ragErr) {
        console.warn("[TextSummary] Optional RAG auto-index skipped:", ragErr.message);
      }
    }

    res.json({ summary, ragIndexed });
  } catch (error) {
    console.error("Text summarization error:", error.message);
    const status = error.message?.includes("PDF appears") || error.message?.includes("Unsupported") ? 400 : 500;
    res.status(status).json({ error: error.message || "Failed to summarize text." });
  } finally {
    safeUnlink(filePath);
  }
};

const handleResume = async (req, res) => {
  const filePath = req.file?.path;
  const rawText = req.body.resumeText || "";
  const jobDescription = (req.body.jobDescription || "").trim();

  if (!req.file && !rawText.trim()) {
    return res.status(400).json({ error: "Upload a resume file or provide resumeText." });
  }

  try {
    const service = req.body.service || "gemini";
    const resumeText = req.file
      ? await resumeService.extractText(filePath, req.file.mimetype)
      : rawText;

    const systemPrompt = buildResumeAtsPrompt(Boolean(jobDescription));

    const prompt = jobDescription
      ? `TARGET JOB DESCRIPTION:\n${jobDescription.slice(0, 6000)}\n\nCANDIDATE RESUME:\n${resumeText.slice(0, 12000)}`
      : `CANDIDATE RESUME:\n${resumeText.slice(0, 12000)}`;

    const { data, attempts, meta } = await generateStructuredJSON({
      prompt,
      systemPrompt,
      service,
      userId: req.user?.id || null,
      endpoint: "analyze_resume",
      validate: validateResumeAnalysis,
    });

    res.json({
      ...data,
      schemaAttempts: attempts,
      meta,
    });
  } catch (error) {
    console.error("Resume analysis error:", error.message);
    const status = error.message?.includes("PDF appears") || error.message?.includes("Unsupported") ? 400 : 500;
    res.status(status).json({ error: error.message || "Failed to analyze resume." });
  } finally {
    safeUnlink(filePath);
  }
};

module.exports = { handleResume, handleTextSummarization };
