// src/services/interview.service.js
const db = require("../db");
const {
  DSA_MODULES,
  SYSTEM_DESIGN_MODULES,
  COMPANY_RUBRICS,
  getModuleById,
  getNextModule,
} = require("../data/interviewCurriculum");
const {
  generateStructuredJSON,
  validateInterviewTurn,
  validateInterviewScorecard,
} = require("../utils/structuredOutput");
const { simulateArchitectureScale } = require("./scaleSimulator.service");
const { CHECKPOINT_BADGES, enrichProblem } = require("../data/blind75Meta");
const { buildCodeVerifierPrompt } = require("../prompts/systemPrompts");

// Graceful in-memory fallback when Postgres isn't migrated/running locally
const memProgress = new Map();  // userId -> Map<moduleId, progressObj>
const memSessions = new Map();  // sessionId -> sessionObj
const memSnapshots = new Map(); // userId -> snapshot[]
const memEnrollments = new Map(); // userId -> Set<sheetId>
const memActivity = new Map(); // userId -> Map<'YYYY-MM-DD', count>
let memSessionSeq = 1;

function getUserMemEnrollments(userId) {
  if (!memEnrollments.has(userId)) memEnrollments.set(userId, new Set());
  return memEnrollments.get(userId);
}

function getUserMemActivity(userId) {
  if (!memActivity.has(userId)) memActivity.set(userId, new Map());
  return memActivity.get(userId);
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

async function recordDailyActivity(userId) {
  const today = todayIsoDate();
  try {
    await db.query(
      `INSERT INTO user_activity_log (user_id, activity_date, solved_count)
       VALUES ($1, $2::date, 1)
       ON CONFLICT (user_id, activity_date)
       DO UPDATE SET solved_count = user_activity_log.solved_count + 1`,
      [userId, today]
    );
  } catch (err) {
    const map = getUserMemActivity(userId);
    map.set(today, (map.get(today) || 0) + 1);
  }
}

async function joinSheet(userId, sheetId = "blind-75") {
  try {
    await db.query(
      `INSERT INTO user_sheet_enrollments (user_id, sheet_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, sheet_id) DO NOTHING`,
      [userId, sheetId]
    );
  } catch (err) {
    getUserMemEnrollments(userId).add(sheetId);
  }
  return { sheetId, joined: true };
}

async function isSheetJoined(userId, sheetId = "blind-75") {
  try {
    const res = await db.query(
      `SELECT 1 FROM user_sheet_enrollments WHERE user_id = $1 AND sheet_id = $2`,
      [userId, sheetId]
    );
    return res.rowCount > 0;
  } catch (err) {
    return getUserMemEnrollments(userId).has(sheetId);
  }
}

async function getActivityMap(userId) {
  const map = new Map();
  try {
    const res = await db.query(
      `SELECT TO_CHAR(activity_date, 'YYYY-MM-DD') AS day, solved_count
       FROM user_activity_log
       WHERE user_id = $1 AND activity_date >= CURRENT_DATE - INTERVAL '84 days'`,
      [userId]
    );
    for (const r of res.rows) map.set(r.day, Number(r.solved_count) || 0);
    return map;
  } catch (err) {
    return getUserMemActivity(userId);
  }
}

function computeStreakStats(activityMap) {
  const heatmap = [];
  const now = new Date();
  for (let i = 83; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCDate(now.getUTCDate() - i);
    const iso = d.toISOString().slice(0, 10);
    heatmap.push({ date: iso, count: activityMap.get(iso) || 0 });
  }

  // Current streak (counting back from today; if today is 0, check yesterday)
  let currentStreak = 0;
  let idx = heatmap.length - 1;
  if (heatmap[idx].count === 0) idx -= 1;
  while (idx >= 0 && heatmap[idx].count > 0) {
    currentStreak += 1;
    idx -= 1;
  }

  let longestStreak = 0;
  let run = 0;
  for (const cell of heatmap) {
    if (cell.count > 0) {
      run += 1;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 0;
    }
  }

  return { currentStreak, longestStreak, heatmap };
}

async function getStreakAndBadges(userId) {
  const [progressMap, activityMap, joined] = await Promise.all([
    loadProgressMap(userId),
    getActivityMap(userId),
    isSheetJoined(userId, "blind-75"),
  ]);

  const dsaProgress = computeTrackProgress(DSA_MODULES, progressMap);
  const { currentStreak, longestStreak, heatmap } = computeStreakStats(activityMap);

  const totalSolved = dsaProgress.reduce(
    (sum, m) => sum + (m.solvedProblems?.length || 0),
    0
  );
  const totalProblems = dsaProgress.reduce(
    (sum, m) => sum + (m.problems?.length || 0),
    0
  );

  const badges = dsaProgress.map((mod) => {
    const meta = CHECKPOINT_BADGES[mod.id] || {
      id: `badge-${mod.id}`,
      name: mod.title,
      icon: "🏅",
      desc: `Completed ${mod.title}`,
    };
    const allSolved =
      (mod.problems?.length || 0) > 0 &&
      (mod.solvedProblems?.length || 0) >= mod.problems.length;
    const earned = mod.status === "passed" || allSolved;
    return { ...meta, moduleId: mod.id, earned };
  });

  badges.push({
    id: "badge-streak-3",
    name: "3-Day Streak",
    icon: "🔥",
    desc: "Solved DSA problems 3 days in a row",
    earned: longestStreak >= 3,
  });
  badges.push({
    id: "badge-blind75",
    name: "Blind 75 Finisher",
    icon: "🏆",
    desc: "Completed all Blind 75 checkpoints",
    earned: dsaProgress.every((m) => m.status === "passed"),
  });

  return {
    joined,
    currentStreak,
    longestStreak,
    totalSolved,
    totalProblems,
    heatmap,
    badges,
  };
}

/**
 * Verifies user-submitted DSA code via AI Judge (+ optional JS sandbox testResults)
 * and marks the problem solved + increments streak ONLY when ACCEPTED.
 */
async function verifyAndMarkProblem({
  userId,
  moduleId,
  problemId,
  language = "javascript",
  code = "",
  testResults = null,
  service = "gemini",
}) {
  const mod = getModuleById(moduleId);
  if (!mod) throw new Error("Module not found.");
  const rawProb = (mod.problems || []).find((p) => p.id === problemId);
  if (!rawProb) throw new Error("Problem not found in this module.");

  const cleanCode = String(code || "").trim();
  if (cleanCode.length < 15) {
    throw new Error("Please write a complete solution before submitting for verification.");
  }

  const problem = enrichProblem(rawProb);

  // If JS sandbox tests ran and failed, immediately fail fast with exact test feedback
  if (
    language === "javascript" &&
    testResults?.ok &&
    testResults.total > 0 &&
    testResults.passed < testResults.total
  ) {
    const failed = (testResults.cases || []).filter((c) => !c.passed).slice(0, 2);
    return {
      verdict: "NEEDS_FIX",
      timeComplexity: "—",
      spaceComplexity: "—",
      feedback: `Your code failed ${testResults.total - testResults.passed}/${testResults.total} sandbox test cases (${failed.map((f) => f.label).join(", ")}). Fix the failing cases and resubmit.`,
      edgeCaseIssues: failed.map((f) => f.error || `${f.label}: expected ${JSON.stringify(f.expected)}`),
      solvedProblems: null,
    };
  }

  const testNote =
    testResults?.ok && testResults.total > 0
      ? `\nSANDBOX TEST RESULTS: ${testResults.passed}/${testResults.total} passed in ${testResults.totalRuntimeMs}ms.`
      : "";

  const { data: verification, meta } = await generateStructuredJSON({
    prompt: `LANGUAGE: ${language}\n${testNote}\n\nCANDIDATE CODE:\n\`\`\`${language}\n${cleanCode.slice(0, 8000)}\n\`\`\``,
    systemPrompt: buildCodeVerifierPrompt(problem),
    service,
    userId,
    endpoint: "dsa_code_verify",
    validate: (obj) => {
      if (!obj || typeof obj !== "object") return { ok: false, error: "Invalid JSON" };
      const v = String(obj.verdict || "").toUpperCase();
      if (v !== "ACCEPTED" && v !== "NEEDS_FIX") {
        return { ok: false, error: 'verdict must be "ACCEPTED" or "NEEDS_FIX"' };
      }
      return {
        ok: true,
        data: {
          verdict: v,
          timeComplexity: String(obj.timeComplexity || "—"),
          spaceComplexity: String(obj.spaceComplexity || "—"),
          feedback: String(obj.feedback || ""),
          edgeCaseIssues: Array.isArray(obj.edgeCaseIssues) ? obj.edgeCaseIssues.map(String) : [],
        },
      };
    },
    maxRetries: 1,
  });

  // Save submission history
  try {
    await db.query(
      `INSERT INTO user_dsa_submissions
         (user_id, module_id, problem_id, language, code, verdict, time_complexity, space_complexity, feedback)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        userId,
        moduleId,
        problemId,
        language,
        cleanCode,
        verification.verdict,
        verification.timeComplexity,
        verification.spaceComplexity,
        verification.feedback,
      ]
    );
  } catch {}

  let solvedProblems = null;
  if (verification.verdict === "ACCEPTED") {
    const progressMap = await loadProgressMap(userId);
    const existing = progressMap.get(moduleId);
    const currentSolved = Array.isArray(existing?.solved_problems)
      ? [...existing.solved_problems]
      : [];
    if (!currentSolved.includes(problemId)) {
      currentSolved.push(problemId);
    }
    const status = existing?.status || (mod.order === 1 ? "unlocked" : "locked");

    try {
      await db.query(
        `INSERT INTO interview_module_progress (user_id, track, module_id, status, solved_problems, updated_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, NOW())
         ON CONFLICT (user_id, module_id)
         DO UPDATE SET solved_problems = EXCLUDED.solved_problems, updated_at = NOW()`,
        [userId, mod.track, moduleId, status, JSON.stringify(currentSolved)]
      );
    } catch {
      getUserMemProgress(userId).set(moduleId, {
        module_id: moduleId,
        track: mod.track,
        status,
        best_score: existing?.best_score || 0,
        attempts: existing?.attempts || 0,
        solved_problems: currentSolved,
      });
    }

    await recordDailyActivity(userId);
    solvedProblems = currentSolved;
  }

  return { ...verification, solvedProblems, meta };
}

function getUserMemProgress(userId) {
  if (!memProgress.has(userId)) memProgress.set(userId, new Map());
  return memProgress.get(userId);
}

function getUserMemSnapshots(userId) {
  if (!memSnapshots.has(userId)) memSnapshots.set(userId, []);
  return memSnapshots.get(userId);
}

/**
 * Pure helper: computes unlocked/passed status for a track given stored progress rows.
 * Module #1 in each track is always unlocked; passing Module N unlocks Module N+1.
 */
function computeTrackProgress(modules, progressMap) {
  let prevPassed = true;
  return modules.map((mod, idx) => {
    const saved = progressMap.get(mod.id);
    let status = saved?.status || (idx === 0 ? "unlocked" : "locked");
    if (status === "locked" && prevPassed) {
      status = "unlocked";
    }
    prevPassed = status === "passed";
    return {
      ...mod,
      status,
      bestScore: saved?.best_score || 0,
      attempts: saved?.attempts || 0,
      solvedProblems: Array.isArray(saved?.solved_problems) ? saved.solved_problems : [],
    };
  });
}

async function loadProgressMap(userId) {
  const map = new Map();
  try {
    const res = await db.query(
      `SELECT module_id, track, status, best_score, attempts, solved_problems
       FROM interview_module_progress WHERE user_id = $1`,
      [userId]
    );
    for (const row of res.rows) {
      map.set(row.module_id, row);
    }
    return map;
  } catch (err) {
    return getUserMemProgress(userId);
  }
}

async function getUserSheetsAndProgress(userId) {
  const [progressMap, streakInfo] = await Promise.all([
    loadProgressMap(userId),
    getStreakAndBadges(userId),
  ]);

  const dsaWithMeta = computeTrackProgress(DSA_MODULES, progressMap).map((mod) => ({
    ...mod,
    badge: CHECKPOINT_BADGES[mod.id] || null,
    problems: (mod.problems || []).map(enrichProblem),
  }));

  return {
    dsa: dsaWithMeta,
    systemDesign: computeTrackProgress(SYSTEM_DESIGN_MODULES, progressMap),
    companies: Object.values(COMPANY_RUBRICS),
    blind75Joined: streakInfo.joined,
    streak: streakInfo,
  };
}

async function togglePracticeProblem(userId, moduleId, problemId) {
  const mod = getModuleById(moduleId);
  if (!mod) throw new Error("Module not found.");

  const progressMap = await loadProgressMap(userId);
  const existing = progressMap.get(moduleId);
  const currentSolved = Array.isArray(existing?.solved_problems)
    ? [...existing.solved_problems]
    : [];

  const idx = currentSolved.indexOf(problemId);
  if (idx >= 0) currentSolved.splice(idx, 1);
  else currentSolved.push(problemId);

  const status = existing?.status || (mod.order === 1 ? "unlocked" : "locked");

  try {
    await db.query(
      `INSERT INTO interview_module_progress (user_id, track, module_id, status, solved_problems, updated_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, NOW())
       ON CONFLICT (user_id, module_id)
       DO UPDATE SET solved_problems = EXCLUDED.solved_problems, updated_at = NOW()`,
      [userId, mod.track, moduleId, status, JSON.stringify(currentSolved)]
    );
  } catch (err) {
    getUserMemProgress(userId).set(moduleId, {
      module_id: moduleId,
      track: mod.track,
      status,
      best_score: existing?.best_score || 0,
      attempts: existing?.attempts || 0,
      solved_problems: currentSolved,
    });
  }

  return { moduleId, solvedProblems: currentSolved };
}

function buildInterviewerSystemPrompt({ mode, mod, company, role, currentPhase, hintsUsed, requestHint }) {
  const rubric = COMPANY_RUBRICS[company] || COMPANY_RUBRICS.general;

  const modeContext =
    mode === "dsa"
      ? `DSA GATEKEEPER PROBLEM: "${mod?.gatekeeper?.title || "Algorithmic Problem"}"
Prompt: ${mod?.gatekeeper?.prompt || "Ask a realistic Medium product-company DSA problem."}
Target Complexity: ${mod?.gatekeeper?.expectedComplexity || "Optimal time and space complexity."}
Key Edge Cases to Probe: ${(mod?.gatekeeper?.edgeCases || []).join(", ")}`
      : mode === "system_design"
      ? `SYSTEM DESIGN SCENARIO: "${mod?.gatekeeper?.title || "Scalable Distributed System"}"
Prompt: ${mod?.gatekeeper?.prompt || "Design a high-scale web service."}
Expected Architecture Topics: ${mod?.gatekeeper?.expectedComplexity || "APIs, caching, partitioning, queues, bottlenecks."}
Edge Cases / Failure Modes: ${(mod?.gatekeeper?.edgeCases || []).join(", ")}`
      : `BEHAVIORAL & ROLE-BASED INTERVIEW (${role} at ${rubric.name})
Ask realistic STAR-method behavioral & real-world engineering decision questions tailored to ${rubric.name}.`;

  return `
You are a realistic, encouraging yet rigorous Senior Staff Engineer interviewing a candidate for a ${role} role at ${rubric.name}.

COMPANY RUBRIC (${rubric.name}):
Focus: ${rubric.focus}
Bar Criteria:
${rubric.barCriteria.map((c) => `- ${c}`).join("\n")}

${modeContext}

CURRENT INTERVIEW PHASE: ${currentPhase}
Phases in order: CLARIFICATION -> APPROACH -> IMPLEMENTATION -> COMPLEXITY -> READY_TO_GRADE
HINTS USED SO FAR: ${hintsUsed}

INTERVIEWER RULES:
1. Act like a real human interviewer in a live conversation—concise (3-6 sentences), sharp, and natural.
2. NEVER dump the full solution code or complete architecture diagram.
3. ${
    requestHint
      ? "The candidate explicitly requested a HINT. Give a progressive, targeted hint (Level 1 nudge or Level 2 pattern/data-structure pointer) without solving it for them, and set hintGiven: true."
      : "If the candidate's answer has a gap or bug, ask a probing follow-up question. If their code or architecture diagram is provided, critique specific lines/components they actually wrote or drew."
  }
4. Advance "nextPhase" only when the candidate has reasonably covered the current phase.

Return ONLY valid JSON:
{
  "reply": "<your conversational response in markdown>",
  "nextPhase": "CLARIFICATION" | "APPROACH" | "IMPLEMENTATION" | "COMPLEXITY" | "READY_TO_GRADE",
  "hintGiven": true | false,
  "followUpTopic": "<short 2-5 word label of what you're probing next>"
}
`.trim();
}

async function startSession({
  userId,
  mode = "dsa",
  moduleId = "",
  company = "general",
  role = "SDE-1",
  service = "gemini",
}) {
  const mod = moduleId ? getModuleById(moduleId) : null;
  const rubric = COMPANY_RUBRICS[company] || COMPANY_RUBRICS.general;

  const starterCode = mod?.gatekeeper?.starterCode || "";
  const openingFallback =
    mode === "dsa" && mod
      ? `Welcome! Today we're doing a **${rubric.name} (${role})** DSA gatekeeper interview on **${mod.title}**.\n\n**Problem: ${mod.gatekeeper.title}**\n${mod.gatekeeper.prompt}\n\nBefore writing code, what clarifying questions or constraints would you like to confirm?`
      : mode === "system_design" && mod
      ? `Welcome! Today we're running a **${rubric.name} (${role})** System Design round.\n\n**Scenario: ${mod.gatekeeper.title}**\n${mod.gatekeeper.prompt}\n\nStart by clarifying functional & non-functional requirements, then begin sketching components on the architecture canvas on the left.`
      : `Welcome! Let's run a **${rubric.name} (${role})** behavioral & technical round. Tell me about the most technically challenging project you've built—what problem did it solve, and what trade-offs did you make?`;

  let openingReply = openingFallback;
  try {
    const sysPrompt = buildInterviewerSystemPrompt({
      mode,
      mod,
      company,
      role,
      currentPhase: "CLARIFICATION",
      hintsUsed: 0,
      requestHint: false,
    });
    const res = await generateStructuredJSON({
      prompt: "Begin the interview naturally. Introduce the role, company, and problem clearly, and ask the candidate to clarify requirements first.",
      systemPrompt: sysPrompt,
      service,
      userId,
      endpoint: "interview_start",
      validate: validateInterviewTurn,
      maxRetries: 1,
    });
    openingReply = res.data.reply;
  } catch (err) {
    // Graceful fallback to curated opening if LLM provider isn't configured yet
    console.warn("[Interview] Using curated opening fallback:", err.message);
  }

  const initialMessages = [
    {
      role: "interviewer",
      content: openingReply,
      phase: "CLARIFICATION",
      timestamp: new Date().toISOString(),
    },
  ];

  try {
    const res = await db.query(
      `INSERT INTO interview_sessions
         (user_id, mode, module_id, company, role, current_phase, messages, code_snapshot)
       VALUES ($1, $2, $3, $4, $5, 'CLARIFICATION', $6::jsonb, $7)
       RETURNING *`,
      [userId, mode, moduleId, company, role, JSON.stringify(initialMessages), starterCode]
    );
    return attachModuleMeta(res.rows[0]);
  } catch (err) {
    const session = {
      id: memSessionSeq++,
      user_id: userId,
      mode,
      module_id: moduleId,
      company,
      role,
      current_phase: "CLARIFICATION",
      hints_used: 0,
      messages: initialMessages,
      code_snapshot: starterCode,
      diagram_json: { nodes: [], edges: [] },
      scorecard: null,
      elapsed_seconds: 0,
      status: "active",
      created_at: new Date().toISOString(),
      completed_at: null,
    };
    memSessions.set(session.id, session);
    return attachModuleMeta(session);
  }
}

/**
 * Generates a custom mock interview tailored directly to any pasted Job Description.
 */
async function startCustomJdSession({
  userId,
  jobDescription,
  companyName = "Target Company",
  role = "SDE-1",
  mode = "dsa",
  service = "gemini",
}) {
  if (!jobDescription || String(jobDescription).trim().length < 20) {
    throw new Error("Please paste a Job Description (at least 20 characters).");
  }

  const jdClean = String(jobDescription).trim().slice(0, 6000);
  const companySlug = String(companyName || "custom").trim().slice(0, 60);

  let openingReply = `Welcome to your custom **${companySlug} (${role})** ${mode.toUpperCase()} mock interview tailored to your Job Description. Let's dive in—what clarifying questions would you like to ask first?`;
  let starterCode = mode === "dsa" ? `function solve(input) {\n  // Implement your solution\n  \n}\n` : "";

  try {
    const { data } = await generateStructuredJSON({
      prompt: `JOB DESCRIPTION:\n${jdClean}\n\nTARGET ROLE: ${role} at ${companySlug}\nROUND MODE: ${mode}`,
      systemPrompt: `
You are a Senior Staff Engineer creating a bespoke ${mode.toUpperCase()} interview question directly from the candidate's Job Description.
Return ONLY valid JSON:
{
  "openingPrompt": "<concise realistic opening introducing the tailored ${mode} problem/scenario and asking for clarifications>",
  "starterCode": "<short JS starter function signature if mode is dsa, else empty string>"
}
`.trim(),
      service,
      userId,
      endpoint: "interview_custom_jd",
      maxRetries: 1,
    });
    if (data?.openingPrompt) openingReply = data.openingPrompt;
    if (mode === "dsa" && data?.starterCode) starterCode = data.starterCode;
  } catch (err) {
    console.warn("[Custom JD] Falling back to generic custom opening:", err.message);
  }

  const initialMessages = [
    {
      role: "interviewer",
      content: openingReply,
      phase: "CLARIFICATION",
      timestamp: new Date().toISOString(),
    },
  ];

  try {
    const res = await db.query(
      `INSERT INTO interview_sessions
         (user_id, mode, module_id, company, role, current_phase, messages, code_snapshot)
       VALUES ($1, $2, '', $3, $4, 'CLARIFICATION', $5::jsonb, $6)
       RETURNING *`,
      [userId, mode, companySlug, role, JSON.stringify(initialMessages), starterCode]
    );
    return res.rows[0];
  } catch (err) {
    const session = {
      id: memSessionSeq++,
      user_id: userId,
      mode,
      module_id: "",
      company: companySlug,
      role,
      current_phase: "CLARIFICATION",
      hints_used: 0,
      messages: initialMessages,
      code_snapshot: starterCode,
      diagram_json: { nodes: [], edges: [] },
      scorecard: null,
      elapsed_seconds: 0,
      status: "active",
      created_at: new Date().toISOString(),
      completed_at: null,
    };
    memSessions.set(session.id, session);
    return session;
  }
}

function attachModuleMeta(session) {
  if (!session) return null;
  const mod = session.module_id ? getModuleById(session.module_id) : null;
  if (!mod?.gatekeeper) return session;
  return {
    ...session,
    gatekeeperMeta: {
      title: mod.gatekeeper.title,
      functionName: mod.gatekeeper.functionName || "",
      testCases: mod.gatekeeper.testCases || [],
    },
  };
}

async function getSession(userId, sessionId) {
  try {
    const res = await db.query(
      `SELECT * FROM interview_sessions WHERE id = $1 AND user_id = $2`,
      [sessionId, userId]
    );
    return attachModuleMeta(res.rows[0] || null);
  } catch (err) {
    const s = memSessions.get(Number(sessionId));
    return s && s.user_id === userId ? attachModuleMeta(s) : null;
  }
}

async function listSessions(userId) {
  try {
    const res = await db.query(
      `SELECT id, mode, module_id, company, role, current_phase, hints_used, status, scorecard, created_at, completed_at
       FROM interview_sessions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [userId]
    );
    return res.rows;
  } catch (err) {
    return Array.from(memSessions.values())
      .filter((s) => s.user_id === userId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 30);
  }
}

async function submitTurn({
  userId,
  sessionId,
  message = "",
  code = "",
  diagram = null,
  testResults = null,
  requestHint = false,
  service = "gemini",
}) {
  const session = await getSession(userId, sessionId);
  if (!session) throw new Error("Interview session not found.");
  if (session.status !== "active") {
    throw new Error("This interview session is already completed.");
  }

  const mod = session.module_id ? getModuleById(session.module_id) : null;
  const userContent = requestHint
    ? message.trim() || "I'm stuck — could I get a small hint without spoiling the full solution?"
    : message.trim();

  if (!userContent) throw new Error("Message is required.");

  const messages = Array.isArray(session.messages) ? [...session.messages] : [];
  messages.push({
    role: "candidate",
    content: userContent,
    requestedHint: Boolean(requestHint),
    timestamp: new Date().toISOString(),
  });

  const transcript = messages
    .slice(-10)
    .map((m) => `${m.role === "interviewer" ? "INTERVIEWER" : "CANDIDATE"}: ${m.content}`)
    .join("\n\n");

  const codeContext =
    session.mode === "dsa" && code?.trim()
      ? `\n\nCANDIDATE'S CURRENT CODE:\n\`\`\`\n${code.slice(0, 6000)}\n\`\`\``
      : "";

  const testContext =
    session.mode === "dsa" && testResults
      ? `\n\nSANDBOX TEST RUNNER RESULTS: ${testResults.passed}/${testResults.total} tests passed. Failures: ${JSON.stringify(
          (testResults.cases || []).filter((c) => !c.passed).slice(0, 3)
        )}`
      : "";

  const diagramContext =
    session.mode === "system_design" && diagram?.nodes?.length
      ? `\n\nCANDIDATE'S LIVE ARCHITECTURE DIAGRAM (JSON):\nNodes: ${JSON.stringify(
          diagram.nodes.map((n) => ({ id: n.id, type: n.type, label: n.label }))
        )}\nConnections: ${JSON.stringify(diagram.edges || [])}\nSCALE STRESS-TEST: ${JSON.stringify(
          simulateArchitectureScale(diagram).findings.map((f) => `${f.severity}: ${f.title}`)
        )}`
      : "";

  const sysPrompt = buildInterviewerSystemPrompt({
    mode: session.mode,
    mod,
    company: session.company,
    role: session.role,
    currentPhase: session.current_phase,
    hintsUsed: session.hints_used || 0,
    requestHint,
  });

  const { data: turn, meta } = await generateStructuredJSON({
    prompt: `CONVERSATION SO FAR:\n${transcript}${codeContext}${testContext}${diagramContext}\n\nRespond to the candidate's latest message.`,
    systemPrompt: sysPrompt,
    service,
    userId,
    endpoint: "interview_turn",
    validate: validateInterviewTurn,
    maxRetries: 1,
  });

  const newHintsUsed = (session.hints_used || 0) + (requestHint || turn.hintGiven ? 1 : 0);

  messages.push({
    role: "interviewer",
    content: turn.reply,
    phase: turn.nextPhase,
    hintGiven: turn.hintGiven,
    followUpTopic: turn.followUpTopic,
    timestamp: new Date().toISOString(),
  });

  try {
    const res = await db.query(
      `UPDATE interview_sessions
       SET messages = $1::jsonb,
           current_phase = $2,
           hints_used = $3,
           code_snapshot = $4,
           diagram_json = $5::jsonb
       WHERE id = $6 AND user_id = $7
       RETURNING *`,
      [
        JSON.stringify(messages),
        turn.nextPhase,
        newHintsUsed,
        code || session.code_snapshot || "",
        JSON.stringify(diagram || session.diagram_json || { nodes: [], edges: [] }),
        sessionId,
        userId,
      ]
    );
    return { session: attachModuleMeta(res.rows[0]), turn, meta };
  } catch (err) {
    session.messages = messages;
    session.current_phase = turn.nextPhase;
    session.hints_used = newHintsUsed;
    session.code_snapshot = code || session.code_snapshot || "";
    session.diagram_json = diagram || session.diagram_json || { nodes: [], edges: [] };
    return { session: attachModuleMeta(session), turn, meta };
  }
}

async function finishAndGradeSession({
  userId,
  sessionId,
  code = "",
  diagram = null,
  testResults = null,
  elapsedSeconds = 0,
  service = "gemini",
}) {
  const session = await getSession(userId, sessionId);
  if (!session) throw new Error("Interview session not found.");

  const mod = session.module_id ? getModuleById(session.module_id) : null;
  const rubric = COMPANY_RUBRICS[session.company] || COMPANY_RUBRICS.general;

  const transcript = (session.messages || [])
    .map((m) => `${m.role === "interviewer" ? "INTERVIEWER" : "CANDIDATE"}: ${m.content}`)
    .join("\n\n");

  const finalCode = code || session.code_snapshot || "";
  const finalDiagram = diagram || session.diagram_json || { nodes: [], edges: [] };

  const systemPrompt = `
You are a Bar Raiser & Hiring Committee Evaluator for ${rubric.name} (${session.role}).
Grade the candidate's mock interview fairly and strictly based on the transcript, code/diagram, and hints used (${session.hints_used || 0}).
A score >= 70 with solid problem solving and correct core logic earns "PASS"; otherwise "REVISE".

Return ONLY valid JSON with this exact schema:
{
  "verdict": "PASS" | "REVISE",
  "overallScore": <integer 0-100>,
  "summary": "<2-3 sentence hiring committee summary>",
  "dimensions": {
    "problemSolving": <0-100>,
    "codeOrDesignQuality": <0-100>,
    "complexityAndScale": <0-100>,
    "communication": <0-100>
  },
  "strengths": ["strength 1", "strength 2"],
  "weakSpots": ["specific weak spot 1", "specific weak spot 2"],
  "revisionPlan": ["concrete revision action 1", "concrete revision action 2"]
}
`.trim();

  const safeElapsed = Math.max(0, Math.round(Number(elapsedSeconds) || 0));

  const prompt = [
    `MODE: ${session.mode.toUpperCase()}`,
    mod ? `MODULE: ${mod.title} — ${mod.gatekeeper.title}\nEXPECTED: ${mod.gatekeeper.expectedComplexity}` : "",
    `HINTS USED: ${session.hints_used || 0} | TIME TAKEN: ${Math.round(safeElapsed / 60)} min`,
    testResults ? `SANDBOX TEST RESULTS: ${testResults.passed}/${testResults.total} passed` : "",
    `TRANSCRIPT:\n${transcript}`,
    finalCode ? `\nFINAL CODE:\n${finalCode.slice(0, 6000)}` : "",
    finalDiagram?.nodes?.length ? `\nFINAL ARCHITECTURE DIAGRAM:\n${JSON.stringify(finalDiagram)}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const { data: scorecard, meta } = await generateStructuredJSON({
    prompt,
    systemPrompt,
    service,
    userId,
    endpoint: "interview_grade",
    validate: validateInterviewScorecard,
    maxRetries: 2,
  });

  const finalStatus = scorecard.verdict === "PASS" ? "passed" : "revise";
  let unlockedNextModule = null;

  // Persist session completion
  try {
    await db.query(
      `UPDATE interview_sessions
       SET status = $1, scorecard = $2::jsonb, code_snapshot = $3, diagram_json = $4::jsonb, elapsed_seconds = $5, completed_at = NOW()
       WHERE id = $6 AND user_id = $7`,
      [finalStatus, JSON.stringify(scorecard), finalCode, JSON.stringify(finalDiagram), safeElapsed, sessionId, userId]
    );
  } catch (err) {
    session.status = finalStatus;
    session.scorecard = scorecard;
    session.code_snapshot = finalCode;
    session.diagram_json = finalDiagram;
    session.elapsed_seconds = safeElapsed;
    session.completed_at = new Date().toISOString();
  }

  // Record readiness snapshot
  try {
    await db.query(
      `INSERT INTO interview_readiness_snapshots
         (user_id, session_id, mode, module_id, company, overall_score, hints_used, elapsed_seconds, verdict)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        userId,
        session.id,
        session.mode,
        session.module_id || "",
        session.company || "general",
        scorecard.overallScore,
        session.hints_used || 0,
        safeElapsed,
        scorecard.verdict,
      ]
    );
  } catch (err) {
    getUserMemSnapshots(userId).push({
      id: Date.now(),
      session_id: session.id,
      mode: session.mode,
      module_id: session.module_id || "",
      company: session.company || "general",
      overall_score: scorecard.overallScore,
      hints_used: session.hints_used || 0,
      elapsed_seconds: safeElapsed,
      verdict: scorecard.verdict,
      created_at: new Date().toISOString(),
    });
  }

  // Evaluate Mastery Gate unlock if this session belongs to a sheet module
  if (scorecard.verdict === "PASS") {
    await recordDailyActivity(userId);
  }
  if (mod) {
    const newModStatus = scorecard.verdict === "PASS" ? "passed" : "unlocked";
    const nextMod = scorecard.verdict === "PASS" ? getNextModule(mod.id) : null;

    try {
      await db.query(
        `INSERT INTO interview_module_progress (user_id, track, module_id, status, best_score, attempts, updated_at)
         VALUES ($1, $2, $3, $4, $5, 1, NOW())
         ON CONFLICT (user_id, module_id)
         DO UPDATE SET
           status = CASE WHEN interview_module_progress.status = 'passed' THEN 'passed' ELSE EXCLUDED.status END,
           best_score = GREATEST(interview_module_progress.best_score, EXCLUDED.best_score),
           attempts = interview_module_progress.attempts + 1,
           updated_at = NOW()`,
        [userId, mod.track, mod.id, newModStatus, scorecard.overallScore]
      );

      if (nextMod) {
        await db.query(
          `INSERT INTO interview_module_progress (user_id, track, module_id, status, updated_at)
           VALUES ($1, $2, $3, 'unlocked', NOW())
           ON CONFLICT (user_id, module_id)
           DO UPDATE SET
             status = CASE WHEN interview_module_progress.status = 'locked' THEN 'unlocked' ELSE interview_module_progress.status END,
             updated_at = NOW()`,
          [userId, nextMod.track, nextMod.id]
        );
        unlockedNextModule = { id: nextMod.id, title: nextMod.title };
      }
    } catch (err) {
      const mem = getUserMemProgress(userId);
      const cur = mem.get(mod.id) || { best_score: 0, attempts: 0, solved_problems: [] };
      mem.set(mod.id, {
        module_id: mod.id,
        track: mod.track,
        status: cur.status === "passed" ? "passed" : newModStatus,
        best_score: Math.max(cur.best_score || 0, scorecard.overallScore),
        attempts: (cur.attempts || 0) + 1,
        solved_problems: cur.solved_problems || [],
      });
      if (nextMod) {
        const nxt = mem.get(nextMod.id) || { best_score: 0, attempts: 0, solved_problems: [] };
        if (!nxt.status || nxt.status === "locked") {
          mem.set(nextMod.id, { ...nxt, module_id: nextMod.id, track: nextMod.track, status: "unlocked" });
        }
        unlockedNextModule = { id: nextMod.id, title: nextMod.title };
      }
    }
  }

  return { scorecard, unlockedNextModule, meta };
}

async function getProgressAnalytics(userId) {
  const sheets = await getUserSheetsAndProgress(userId);
  let snapshots = [];

  try {
    const res = await db.query(
      `SELECT id, session_id, mode, module_id, company, overall_score, hints_used, elapsed_seconds, verdict, created_at
       FROM interview_readiness_snapshots
       WHERE user_id = $1
       ORDER BY created_at ASC`,
      [userId]
    );
    snapshots = res.rows;
  } catch (err) {
    snapshots = getUserMemSnapshots(userId);
  }

  const totalInterviews = snapshots.length;
  const passedCount = snapshots.filter((s) => s.verdict === "PASS").length;
  const baselineScore = totalInterviews > 0 ? snapshots[0].overall_score : 0;
  const recentWindow = snapshots.slice(-3);
  const currentReadiness = recentWindow.length
    ? Math.round(recentWindow.reduce((sum, s) => sum + s.overall_score, 0) / recentWindow.length)
    : 0;
  const avgHints = totalInterviews
    ? Number((snapshots.reduce((sum, s) => sum + (s.hints_used || 0), 0) / totalInterviews).toFixed(1))
    : 0;
  const timed = snapshots.filter((s) => (s.elapsed_seconds || 0) > 0);
  const avgSolveMinutes = timed.length
    ? Number((timed.reduce((sum, s) => sum + s.elapsed_seconds, 0) / timed.length / 60).toFixed(1))
    : 0;

  const allModules = [...sheets.dsa, ...sheets.systemDesign];
  const passedModules = allModules.filter((m) => m.status === "passed").length;

  return {
    baselineScore,
    currentReadiness,
    deltaScore: currentReadiness - baselineScore,
    totalInterviews,
    passRate: totalInterviews ? Math.round((passedCount / totalInterviews) * 100) : 0,
    avgHints,
    avgSolveMinutes,
    passedModules,
    totalModules: allModules.length,
    timeline: snapshots.slice(-15),
    moduleMastery: allModules.map((m) => ({
      id: m.id,
      title: m.title,
      track: m.track,
      status: m.status,
      bestScore: m.bestScore,
      attempts: m.attempts,
    })),
  };
}

module.exports = {
  computeTrackProgress,
  computeStreakStats,
  getUserSheetsAndProgress,
  joinSheet,
  getStreakAndBadges,
  verifyAndMarkProblem,
  togglePracticeProblem,
  startSession,
  startCustomJdSession,
  getSession,
  listSessions,
  submitTurn,
  finishAndGradeSession,
  getProgressAnalytics,
};
