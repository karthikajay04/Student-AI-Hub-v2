// src/controllers/youtube.controller.js
const { getTranscriptText } = require("../services/youtube.service");
const aiGateway = require("../services/aiGateway.service");
const ragService = require("../services/rag.service");
const { VIDEO_SUMMARIZER } = require("../prompts/systemPrompts");

async function handleVideoSummary(req, res) {
  try {
    const {
      videoUrl,
      transcriptText,
      service = "gemini",
      indexToKnowledgeBase = true,
    } = req.body;

    if (!videoUrl) {
      return res.status(400).json({ error: "Video URL is required." });
    }

    let finalTranscript = transcriptText;

    if (!transcriptText) {
      try {
        finalTranscript = await getTranscriptText(videoUrl);
      } catch (err) {
        return res.status(400).json({
          error: "This video has no transcript available. Paste manually.",
          requiresManualTranscript: true,
        });
      }
    }

    if (!finalTranscript || finalTranscript.length < 50) {
      return res.status(400).json({
        error: "Transcript too short to summarize.",
        requiresManualTranscript: true,
      });
    }

    const prompt = `Transcript:\n${finalTranscript.slice(0, 24000)}`;

    const result = await aiGateway.generate({
      prompt,
      systemPrompt: VIDEO_SUMMARIZER,
      service,
      userId: req.user?.id || null,
      endpoint: "summarize_video",
    });

    let ragIndexed = null;
    if (indexToKnowledgeBase && req.user?.id) {
      try {
        const ingested = await ragService.ingestDocument({
          userId: req.user.id,
          title: `YouTube Video (${videoUrl.slice(-11)})`,
          content: finalTranscript,
          sourceType: "youtube",
          sourceRef: videoUrl,
          summary: result.text,
        });
        ragIndexed = {
          documentId: ingested.document.id,
          chunksIndexed: ingested.chunksIndexed,
        };
      } catch (ragErr) {
        console.warn("[YouTube] Optional RAG auto-index skipped:", ragErr.message);
      }
    }

    return res.json({
      summary: result.text,
      transcriptUsed: transcriptText ? "manual" : "auto",
      source: result.source,
      meta: result.meta,
      ragIndexed,
    });
  } catch (error) {
    console.error("Video summary error:", error.message);
    return res.status(500).json({ error: "Server error while summarizing video." });
  }
}

module.exports = { handleVideoSummary };
