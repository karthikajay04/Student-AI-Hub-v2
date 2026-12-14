// src/utils/structuredOutput.js
const aiGateway = require("../services/aiGateway.service");

/**
 * Extracts the first valid JSON object or array from raw LLM text (strips markdown fences).
 */
function extractJSON(raw = "") {
  const cleaned = String(raw)
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

  const firstObj = cleaned.indexOf("{");
  const lastObj = cleaned.lastIndexOf("}");
  if (firstObj !== -1 && lastObj > firstObj) {
    return JSON.parse(cleaned.slice(firstObj, lastObj + 1));
  }
  return JSON.parse(cleaned);
}

/**
 * Generates schema-validated JSON from the AI Gateway with automatic repair retries.
 * @param {object} opts
 * @param {function} opts.validate - returns { ok: true, data } or { ok: false, error: string }
 */
async function generateStructuredJSON({
  prompt,
  systemPrompt,
  service = "gemini",
  userId = null,
  endpoint = "structured_json",
  validate,
  maxRetries = 2,
}) {
  let currentPrompt = prompt;
  let lastError = "Unknown validation error";
  let lastMeta = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await aiGateway.generate({
      prompt: currentPrompt,
      systemPrompt: `${systemPrompt}\n\nCRITICAL: Respond with ONLY valid raw JSON. No markdown fences, no commentary.`,
      service,
      userId,
      endpoint,
      useCache: attempt === 0,
    });
    lastMeta = res.meta;

    try {
      const parsed = extractJSON(res.text);
      if (typeof validate === "function") {
        const checked = validate(parsed);
        if (!checked.ok) {
          throw new Error(checked.error || "Schema validation failed");
        }
        return { data: checked.data, attempts: attempt + 1, meta: lastMeta };
      }
      return { data: parsed, attempts: attempt + 1, meta: lastMeta };
    } catch (err) {
      lastError = err.message;
      currentPrompt = `${prompt}\n\nYour previous output failed JSON schema validation with error: "${lastError}".\nReturn ONLY valid JSON matching the exact requested schema.`;
    }
  }

  throw new Error(`Structured output failed after ${maxRetries + 1} attempts: ${lastError}`);
}

/**
 * Validator for Resume + optional Job Description ATS analysis.
 */
function validateResumeAnalysis(obj) {
  if (!obj || typeof obj !== "object") {
    return { ok: false, error: "Root must be a JSON object" };
  }
  const score = Number(obj.score);
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    return { ok: false, error: '"score" must be a number between 0 and 100' };
  }
  if (!Array.isArray(obj.tips) || obj.tips.length === 0) {
    return { ok: false, error: '"tips" must be a non-empty array of strings' };
  }

  return {
    ok: true,
    data: {
      score: Math.round(score),
      summary: typeof obj.summary === "string" ? obj.summary : "",
      matchedSkills: Array.isArray(obj.matchedSkills) ? obj.matchedSkills.map(String) : [],
      missingSkills: Array.isArray(obj.missingSkills) ? obj.missingSkills.map(String) : [],
      tips: obj.tips.map(String),
      bulletRewrites: Array.isArray(obj.bulletRewrites) ? obj.bulletRewrites.slice(0, 3) : [],
    },
  };
}

const VALID_PHASES = [
  "CLARIFICATION",
  "APPROACH",
  "IMPLEMENTATION",
  "COMPLEXITY",
  "READY_TO_GRADE",
];

/**
 * Validator for a single stateful AI interviewer turn.
 */
function validateInterviewTurn(obj) {
  if (!obj || typeof obj !== "object") {
    return { ok: false, error: "Root must be a JSON object" };
  }
  if (typeof obj.reply !== "string" || !obj.reply.trim()) {
    return { ok: false, error: '"reply" must be a non-empty string' };
  }
  const nextPhase = VALID_PHASES.includes(obj.nextPhase)
    ? obj.nextPhase
    : "APPROACH";

  return {
    ok: true,
    data: {
      reply: obj.reply.trim(),
      nextPhase,
      hintGiven: Boolean(obj.hintGiven),
      followUpTopic: typeof obj.followUpTopic === "string" ? obj.followUpTopic : "",
    },
  };
}

/**
 * Validator for final Interview Hiring Scorecard (determines Mastery Gate PASS/REVISE).
 */
function validateInterviewScorecard(obj) {
  if (!obj || typeof obj !== "object") {
    return { ok: false, error: "Root must be a JSON object" };
  }
  const overallScore = Number(obj.overallScore);
  if (!Number.isFinite(overallScore) || overallScore < 0 || overallScore > 100) {
    return { ok: false, error: '"overallScore" must be a number between 0 and 100' };
  }
  const verdict = String(obj.verdict || "").toUpperCase();
  if (verdict !== "PASS" && verdict !== "REVISE") {
    return { ok: false, error: '"verdict" must be "PASS" or "REVISE"' };
  }
  const dims = obj.dimensions || {};
  const clampDim = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : Math.round(overallScore);
  };

  return {
    ok: true,
    data: {
      verdict: overallScore >= 70 && verdict === "PASS" ? "PASS" : "REVISE",
      overallScore: Math.round(overallScore),
      summary: typeof obj.summary === "string" ? obj.summary.trim() : "",
      dimensions: {
        problemSolving: clampDim(dims.problemSolving),
        codeOrDesignQuality: clampDim(dims.codeOrDesignQuality),
        complexityAndScale: clampDim(dims.complexityAndScale),
        communication: clampDim(dims.communication),
      },
      strengths: Array.isArray(obj.strengths) ? obj.strengths.map(String).slice(0, 5) : [],
      weakSpots: Array.isArray(obj.weakSpots) ? obj.weakSpots.map(String).slice(0, 5) : [],
      revisionPlan: Array.isArray(obj.revisionPlan) ? obj.revisionPlan.map(String).slice(0, 5) : [],
    },
  };
}

module.exports = {
  extractJSON,
  generateStructuredJSON,
  validateResumeAnalysis,
  validateInterviewTurn,
  validateInterviewScorecard,
};
