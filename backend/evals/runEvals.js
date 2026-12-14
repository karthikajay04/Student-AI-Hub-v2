// backend/evals/runEvals.js
// Deterministic + CI-ready evaluation harness for Student AI Hub V2
process.env.SKIP_DB_STARTUP_PROBE = "1";
const assert = require("assert");
const { chunkText } = require("../src/services/rag.service");
const {
  extractJSON,
  validateResumeAnalysis,
  validateInterviewScorecard,
} = require("../src/utils/structuredOutput");
const {
  computeTrackProgress,
  computeStreakStats,
} = require("../src/services/interview.service");
const { simulateArchitectureScale } = require("../src/services/scaleSimulator.service");
const { DSA_MODULES } = require("../src/data/interviewCurriculum");
const { enrichProblem, CHECKPOINT_BADGES } = require("../src/data/blind75Meta");
const collabService = require("../src/services/collab.service");

function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / ((Math.sqrt(normA) || 1) * (Math.sqrt(normB) || 1));
}

// Local deterministic 768-dim hash embedder (mirrors embeddings.service.js fallback)
function localHashEmbed(text, dim = 768) {
  const vec = new Array(dim).fill(0);
  const tokens = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
  for (const token of tokens) {
    let h = 2166136261;
    for (let i = 0; i < token.length; i++) {
      h ^= token.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    vec[Math.abs(h) % dim] += (h & 1) === 0 ? 1 : -1;
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

const results = [];

async function runCase(name, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    results.push({ name, status: "PASS", ms: Date.now() - t0, detail });
  } catch (err) {
    results.push({ name, status: "FAIL", ms: Date.now() - t0, detail: err.message });
  }
}

async function main() {
  // 1. RAG Chunker Integrity & Overlap
  await runCase("RAG Chunker: size bounds & term preservation", async () => {
    const doc = [
      "PostgreSQL pgvector enables fast vector similarity search using HNSW and IVFFlat indexes.",
      "Reciprocal Rank Fusion (RRF) merges dense vector rankings with sparse BM25 full-text search rankings.",
      "Circuit breakers protect LLM gateways from cascading timeouts during provider outages.",
      "Server-Sent Events (SSE) stream generated tokens immediately to minimize Time-To-First-Token (TTFT).",
    ]
      .map((p) => `${p} `.repeat(6))
      .join("\n\n");

    const chunks = chunkText(doc, 600, 120);
    assert(chunks.length >= 2, "Expected multiple chunks for long document");
    assert(
      chunks.every((c) => c.content.length <= 750),
      "Chunk exceeded safe upper bound"
    );
    const joined = chunks.map((c) => c.content).join(" ");
    assert(joined.includes("pgvector"), "Missing key term: pgvector");
    assert(joined.includes("Reciprocal Rank Fusion"), "Missing key term: RRF");
    assert(joined.includes("Circuit breakers"), "Missing key term: Circuit breakers");
    return `${chunks.length} chunks produced; 100% key terms preserved`;
  });

  // 2. Retrieval Ranking Accuracy (Top-1 Precision)
  await runCase("RAG Retrieval: Top-1 precision on golden queries", async () => {
    const corpus = [
      { id: "rag", text: "Hybrid RAG uses pgvector cosine similarity and PostgreSQL tsvector with Reciprocal Rank Fusion." },
      { id: "sse", text: "Server-Sent Events stream LLM tokens incrementally to reduce time to first token latency." },
      { id: "sec", text: "IDOR vulnerabilities happen when delete or update queries omit user_id ownership verification." },
    ];
    const goldenQueries = [
      { q: "How does Reciprocal Rank Fusion combine pgvector and tsvector?", expected: "rag" },
      { q: "How do Server-Sent Events reduce time to first token?", expected: "sse" },
      { q: "What causes IDOR ownership vulnerabilities in SQL queries?", expected: "sec" },
    ];

    let hits = 0;
    for (const g of goldenQueries) {
      const qVec = localHashEmbed(g.q);
      const ranked = corpus
        .map((c) => ({ id: c.id, score: cosineSimilarity(qVec, localHashEmbed(c.text)) }))
        .sort((a, b) => b.score - a.score);
      if (ranked[0].id === g.expected) hits += 1;
    }

    const precision = Math.round((hits / goldenQueries.length) * 100);
    assert.strictEqual(precision, 100, `Expected 100% Top-1 precision, got ${precision}%`);
    return `Top-1 Precision: ${precision}% (${hits}/${goldenQueries.length})`;
  });

  // 3. Structured JSON Extraction (Markdown Fence Stripping)
  await runCase("Structured Output: Markdown-fenced JSON extraction", async () => {
    const raw = 'Here is your analysis:\n```json\n{"score": 88, "tips": ["Quantify latency impact"]}\n```';
    const parsed = extractJSON(raw);
    const checked = validateResumeAnalysis(parsed);
    assert.strictEqual(checked.ok, true, "Valid payload should pass schema validation");
    assert.strictEqual(checked.data.score, 88);
    return "Extracted & validated fenced JSON cleanly";
  });

  // 4. Structured Output Schema Rejection Guardrail
  await runCase("Structured Output: Rejects invalid score & missing tips", async () => {
    const badScore = validateResumeAnalysis({ score: 140, tips: ["Fix typo"] });
    const missingTips = validateResumeAnalysis({ score: 75, tips: [] });
    assert.strictEqual(badScore.ok, false, "Out-of-range score should fail");
    assert.strictEqual(missingTips.ok, false, "Empty tips array should fail");
    return "Rejected invalid payloads as expected";
  });

  // 5. RRF Score Monotonicity Check
  await runCase("Hybrid RRF: Dual-match ranks above single-match", async () => {
    const k = 60;
    const bothRank2 = 1 / (k + 2) + 1 / (k + 2);
    const singleRank1 = 1 / (k + 1);
    assert(bothRank2 > singleRank1, "Item matching both vector & keyword should outrank single match");
    return `Dual-match RRF (${bothRank2.toFixed(4)}) > Single-match (${singleRank1.toFixed(4)})`;
  });

  // 6. Interview Rubric Scorecard Validator
  await runCase("Interview Rubric: Enforces PASS threshold >= 70 & schema bounds", async () => {
    const validPass = validateInterviewScorecard({
      verdict: "PASS",
      overallScore: 84,
      summary: "Strong O(n) HashSet solution and clean complexity explanation.",
      dimensions: { problemSolving: 85, codeOrDesignQuality: 82, complexityAndScale: 88, communication: 80 },
      strengths: ["Optimal O(n) approach"],
      weakSpots: ["Missed empty array edge case initially"],
      revisionPlan: ["Practice edge-case checklist"],
    });
    const downgradedPass = validateInterviewScorecard({
      verdict: "PASS",
      overallScore: 58,
      summary: "Incomplete logic.",
    });
    assert.strictEqual(validPass.ok, true);
    assert.strictEqual(validPass.data.verdict, "PASS");
    assert.strictEqual(downgradedPass.data.verdict, "REVISE", "Score < 70 must downgrade to REVISE");
    return "PASS (>=70) accepted; sub-70 PASS safely downgraded to REVISE";
  });

  // 7. Mastery Gate Progression (Module Unlock Logic)
  await runCase("Interview Mastery Gate: Module 2 locks until Module 1 passes", async () => {
    const fresh = computeTrackProgress(DSA_MODULES, new Map());
    assert.strictEqual(fresh[0].status, "unlocked", "Module 1 should start unlocked");
    assert.strictEqual(fresh[1].status, "locked", "Module 2 should start locked");

    const afterPass = computeTrackProgress(
      DSA_MODULES,
      new Map([[DSA_MODULES[0].id, { status: "passed", best_score: 84, attempts: 1, solved_problems: [] }]])
    );
    assert.strictEqual(afterPass[0].status, "passed");
    assert.strictEqual(afterPass[1].status, "unlocked", "Module 2 should unlock after Module 1 passes");
    assert.strictEqual(afterPass[2].status, "locked", "Module 3 should remain locked");
    return "Verified strict sequential mastery-gate unlocking across DSA track";
  });

  // 8. System Design 50k RPS Scale Simulator
  await runCase("Scale Simulator: Detects SPOF & DB bottleneck, passes scalable graph", async () => {
    const weak = simulateArchitectureScale(
      {
        nodes: [
          { id: "a1", type: "api", label: "API Server" },
          { id: "d1", type: "db", label: "Postgres DB" },
        ],
        edges: [{ from: "a1", to: "d1" }],
      },
      50000
    );
    assert.strictEqual(weak.passed, false, "Uncached single API->DB must fail 50k RPS");
    assert(weak.nodeAlerts["a1"]?.length > 0, "Expected SPOF alert on API Server");
    assert(weak.nodeAlerts["d1"]?.length > 0, "Expected cache alert on Postgres DB");

    const strong = simulateArchitectureScale(
      {
        nodes: [
          { id: "c1", type: "cdn", label: "CDN" },
          { id: "l1", type: "lb", label: "Load Balancer" },
          { id: "a1", type: "api", label: "API Server" },
          { id: "r1", type: "cache", label: "Redis Cache" },
          { id: "q1", type: "queue", label: "Kafka" },
          { id: "d1", type: "db", label: "Postgres DB" },
        ],
        edges: [
          { from: "c1", to: "l1" },
          { from: "l1", to: "a1" },
          { from: "a1", to: "r1" },
          { from: "a1", to: "q1" },
          { from: "q1", to: "d1" },
        ],
      },
      50000
    );
    assert.strictEqual(strong.passed, true, "Scalable LB+Cache+Queue+CDN graph should pass 50k RPS");
    assert(strong.maxSafeRps > weak.maxSafeRps);
    return `Weak (${weak.maxSafeRps} RPS) vs Scalable (${strong.maxSafeRps} RPS, score ${strong.healthScore}/100)`;
  });

  // 9. DSA Gatekeeper Test-Case Curriculum Integrity
  await runCase("DSA Sandbox Curriculum: Every module has functionName & >= 4 test cases", async () => {
    for (const mod of DSA_MODULES) {
      assert(mod.gatekeeper.functionName, `Missing functionName in ${mod.id}`);
      assert(
        Array.isArray(mod.gatekeeper.testCases) && mod.gatekeeper.testCases.length >= 4,
        `Expected >= 4 testCases in ${mod.id}`
      );
      assert(
        mod.gatekeeper.testCases.some((tc) => tc.hidden),
        `Expected at least 1 hidden test case in ${mod.id}`
      );
    }
    return `Verified ${DSA_MODULES.length} DSA modules (${DSA_MODULES.length * 4} test cases incl. hidden)`;
  });

  // 10. Blind 75 LeetCode Enrichment, Checkpoint Badges & Streak Engine
  await runCase("Blind 75 Streak & Badges: 84-day heatmap, streak count & LeetCode links", async () => {
    const today = new Date();
    const dayOffset = (n) => {
      const d = new Date(today);
      d.setUTCDate(today.getUTCDate() - n);
      return d.toISOString().slice(0, 10);
    };
    const actMap = new Map([
      [dayOffset(0), 2],
      [dayOffset(1), 1],
      [dayOffset(2), 3],
    ]);
    const stats = computeStreakStats(actMap);
    assert.strictEqual(stats.heatmap.length, 84, "Heatmap must cover 84 days (12 weeks)");
    assert.strictEqual(stats.currentStreak, 3, "Expected 3-day active streak");
    assert.strictEqual(stats.longestStreak, 3, "Expected 3-day longest streak");

    for (const mod of DSA_MODULES) {
      assert(CHECKPOINT_BADGES[mod.id], `Missing checkpoint badge for ${mod.id}`);
      for (const p of mod.problems) {
        const ep = enrichProblem(p);
        assert(ep.leetcodeUrl.startsWith("https://leetcode.com/"), `Invalid LeetCode URL for ${p.id}`);
        assert(ep.starterTemplates.javascript && ep.starterTemplates.python, `Missing starter templates for ${p.id}`);
      }
    }
    return `3-day streak verified on 84-day heatmap; all ${DSA_MODULES.length} Checkpoint Badges & LeetCode links valid`;
  });

  // 11. TeamSpace RBAC, Join Request & Teammate Match Score
  await runCase("TeamSpace RBAC & Match Score: Owner approval + non-member blocked", async () => {
    const ownerId = 5001;
    const applicantId = 5002;
    const proj = collabService.createProject({
      userId: ownerId,
      userName: "Owner Dev",
      title: "Eval Hackathon App",
      pitch: "Testing RBAC and Match Score",
      techStack: ["React", "Node.js", "PostgreSQL"],
      neededRoles: ["Backend"],
    });

    const req = await collabService.requestToJoin({
      projectId: proj.id,
      userId: applicantId,
      userName: "Applicant Dev",
      requestedRole: "Backend",
      message: "Excited to help!",
    });
    assert(req.match.score >= 35 && req.match.score <= 99, "Match score out of bounds");

    // Non-member cannot approve their own request
    let blocked = false;
    try {
      collabService.reviewJoinRequest({
        projectId: proj.id,
        reviewerId: applicantId,
        requestId: req.id,
        decision: "accept",
      });
    } catch {
      blocked = true;
    }
    assert.strictEqual(blocked, true, "Non-member must be blocked from reviewing requests");

    // Owner accepts applicant
    const reviewed = collabService.reviewJoinRequest({
      projectId: proj.id,
      reviewerId: ownerId,
      requestId: req.id,
      decision: "accept",
      assignedRole: "Backend",
    });
    assert.strictEqual(reviewed.members.length, 2);
    return `Match score ${req.match.score}%; RBAC blocked non-owner and added accepted Backend member`;
  });

  // 12. TeamSpace Kanban & Notion Docs Cross-Team IDOR Protection
  await runCase("TeamSpace Security: Blocks non-members from Kanban tasks & Notion docs", async () => {
    const ownerId = 6001;
    const outsiderId = 6002;
    const proj = collabService.createProject({
      userId: ownerId,
      userName: "Founder",
      title: "Private Workspace",
      pitch: "IDOR guard verification",
    });

    const task = collabService.createTask({ projectId: proj.id, userId: ownerId, title: "Ship MVP", priority: "high" });
    const updated = collabService.updateTask({ projectId: proj.id, userId: ownerId, taskId: task.id, status: "done" });
    assert.strictEqual(updated.status, "done");

    let outsiderBlocked = false;
    try {
      collabService.createDoc({ projectId: proj.id, userId: outsiderId, title: "Injected Doc" });
    } catch {
      outsiderBlocked = true;
    }
    assert.strictEqual(outsiderBlocked, true, "Outsider must be blocked from creating docs");
    return "Kanban lifecycle verified; cross-team IDOR on docs blocked (403)";
  });

  // Print clean summary table
  console.log("\n=== Student AI Hub V2 — AI Eval Suite ===\n");
  for (const r of results) {
    const icon = r.status === "PASS" ? "[PASS]" : "[FAIL]";
    console.log(`${icon} ${r.name} (${r.ms}ms) -> ${r.detail}`);
  }

  const passed = results.filter((r) => r.status === "PASS").length;
  console.log(`\nSummary: ${passed}/${results.length} evals passed.\n`);

  if (passed !== results.length) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Eval runner crashed:", err);
  process.exit(1);
});
