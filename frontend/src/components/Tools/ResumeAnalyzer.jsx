import React, { useEffect, useState } from "react";
import {
  Upload,
  FileSearch,
  CheckCircle2,
  AlertTriangle,
  PlusCircle,
  FileEdit,
  Download,
  Printer,
  Plus,
  Trash2,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import { apiClient } from "../../api";
import ToolLayout from "./shared/ToolLayout";
import HistoryDrawer from "./shared/HistoryDrawer";
import { useToolHistory } from "../../hooks/useToolHistory";
import { downloadMarkdown, printHtmlDocument } from "../../utils/exportReport";

const DRAFT_STORAGE_KEY = "student_ai_hub_resume_draft_v2";

const DEFAULT_DRAFT = {
  fullName: "Your Name",
  headline: "Software & AI Engineer (BE Final Year)",
  contact: "you@email.com · github.com/username · linkedin.com/in/username",
  summary:
    "Applied-AI and Full-Stack Engineer focused on building resilient LLM gateways, Hybrid RAG pipelines, and scalable web applications.",
  skills: "TypeScript, React, Node.js, PostgreSQL, pgvector, Docker, Python, System Design",
  experiences: [
    {
      id: "exp-1",
      title: "Student AI Hub V2 — Flagship Applied-AI Platform",
      period: "2025 – 2026",
      bullets: [
        "Built a resilient multi-LLM gateway with automatic failover, circuit breakers, LRU caching, and SSE streaming.",
        "Engineered a Hybrid RAG knowledge base combining pgvector cosine similarity with PostgreSQL full-text search (RRF).",
        "Reduced initial frontend JS bundle by 92% via React.lazy route-level code splitting and vendor chunking.",
      ],
    },
  ],
  education: "B.E. in Computer Science & Engineering — 2026",
};

function loadSavedDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return DEFAULT_DRAFT;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.experiences) && parsed.experiences.length > 0) {
      return { ...DEFAULT_DRAFT, ...parsed };
    }
    // Migrate legacy single-experience shape if present
    if (parsed.experienceTitle || Array.isArray(parsed.bullets)) {
      return {
        ...DEFAULT_DRAFT,
        ...parsed,
        experiences: [
          {
            id: "exp-1",
            title: parsed.experienceTitle || DEFAULT_DRAFT.experiences[0].title,
            period: "",
            bullets: parsed.bullets || DEFAULT_DRAFT.experiences[0].bullets,
          },
        ],
      };
    }
  } catch {
    // ignore storage parse error
  }
  return DEFAULT_DRAFT;
}

function escapeHtml(s = "") {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function serializeDraftToText(draft) {
  const expText = (draft.experiences || [])
    .map((exp) => {
      const header = exp.period ? `${exp.title} (${exp.period})` : exp.title;
      const lines = (exp.bullets || []).filter(Boolean).map((b) => `- ${b}`);
      return [header, ...lines].join("\n");
    })
    .join("\n\n");

  return [
    draft.fullName,
    draft.headline,
    draft.contact,
    "",
    "SUMMARY",
    draft.summary,
    "",
    "TECHNICAL SKILLS",
    draft.skills,
    "",
    "EXPERIENCE & PROJECTS",
    expText,
    "",
    "EDUCATION",
    draft.education,
  ].join("\n");
}

export default function ResumeAnalyzer() {
  const [activeTab, setActiveTab] = useState("analyze");
  const [file, setFile] = useState(null);
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [service, setService] = useState("nemotron");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toastMsg, setToastMsg] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);

  const [draft, setDraft] = useState(loadSavedDraft);
  const history = useToolHistory("resume");

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore quota error
    }
  }, [draft]);

  const handleAnalyze = async (overrideText = null) => {
    const textToAnalyze = overrideText !== null ? overrideText : resumeText;
    if (!file && !textToAnalyze.trim()) {
      setError("Upload a PDF/TXT resume or paste your resume text.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);
    setToastMsg("");

    try {
      const formData = new FormData();
      if (file && overrideText === null) formData.append("resume", file);
      if (textToAnalyze.trim()) formData.append("resumeText", textToAnalyze.trim());
      if (jobDescription.trim()) formData.append("jobDescription", jobDescription.trim());
      formData.append("service", service);

      const res = await apiClient.post("/api/analyze-resume", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setResult(res.data);
      if (res.data.matchedSkills?.length > 0) {
        setDraft((prev) => ({
          ...prev,
          skills: prev.skills || res.data.matchedSkills.join(", "),
        }));
      }

      history.saveEntry({
        type: "resume",
        title: `ATS ${res.data.score}/100 · ${
          overrideText !== null ? "Live draft" : file ? file.name : "Pasted resume"
        }`,
        input: {
          fileName: file?.name || "",
          jobDescription: jobDescription.slice(0, 300),
        },
        output: res.data,
        provider: res.data.meta?.actualProvider || service,
      });
    } catch (err) {
      setError(err.response?.data?.error || "Failed to analyze resume.");
    } finally {
      setLoading(false);
    }
  };

  const handleScoreLiveDraft = () => {
    const serialized = serializeDraftToText(draft);
    setFile(null);
    setResumeText(serialized);
    setActiveTab("analyze");
    handleAnalyze(serialized);
  };

  const applyRewriteToEditor = (afterText) => {
    setDraft((prev) => {
      const exps = [...(prev.experiences || [])];
      if (exps.length === 0) {
        exps.push({ id: `exp-${Date.now()}`, title: "Flagship Project", period: "", bullets: [afterText] });
      } else {
        exps[0] = { ...exps[0], bullets: [...(exps[0].bullets || []), afterText] };
      }
      return { ...prev, experiences: exps };
    });
    setToastMsg("Applied bullet to the live resume editor.");
  };

  const addMissingSkillsToEditor = () => {
    if (!result?.missingSkills?.length) return;
    setDraft((prev) => {
      const existing = prev.skills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const merged = Array.from(new Set([...existing, ...result.missingSkills]));
      return { ...prev, skills: merged.join(", ") };
    });
    setToastMsg("Added missing skills to the live resume editor.");
    setActiveTab("editor");
  };

  const sendGapsToRoadmap = async () => {
    if (!result?.missingSkills?.length) return;
    try {
      const itemRes = await apiClient.post("/api/roadmap", {
        title: "Resume Skill Gaps Prep",
      });
      const itemId = itemRes.data?.item?.id;
      if (itemId) {
        for (const skill of result.missingSkills.slice(0, 6)) {
          await apiClient.post(`/api/roadmap/${itemId}/subtask`, {
            text: `Master & add project evidence for: ${skill}`,
          });
        }
      }
      setToastMsg("Added missing skills to your Study Planner roadmap.");
    } catch {
      setToastMsg("Could not add to roadmap right now.");
    }
  };

  const handleAddExperience = () => {
    setDraft((prev) => ({
      ...prev,
      experiences: [
        ...(prev.experiences || []),
        {
          id: `exp-${Date.now()}`,
          title: "New Project / Internship",
          period: "2025",
          bullets: [""],
        },
      ],
    }));
  };

  const handleUpdateExperience = (expId, patch) => {
    setDraft((prev) => ({
      ...prev,
      experiences: (prev.experiences || []).map((e) =>
        e.id === expId ? { ...e, ...patch } : e
      ),
    }));
  };

  const handleRemoveExperience = (expId) => {
    setDraft((prev) => ({
      ...prev,
      experiences: (prev.experiences || []).filter((e) => e.id !== expId),
    }));
  };

  const handleDownloadResumeMd = () => {
    const expBlocks = (draft.experiences || []).flatMap((exp) => [
      `### ${exp.title}${exp.period ? ` (${exp.period})` : ""}`,
      ...(exp.bullets || []).filter(Boolean).map((b) => `- ${b}`),
      "",
    ]);

    const md = [
      `# ${draft.fullName}`,
      `**${draft.headline}**`,
      draft.contact,
      "",
      "## Summary",
      draft.summary,
      "",
      "## Technical Skills",
      draft.skills,
      "",
      "## Experience & Projects",
      ...expBlocks,
      "## Education",
      draft.education,
    ].join("\n");
    downloadMarkdown(`${draft.fullName.toLowerCase().replace(/\s+/g, "-")}-resume.md`, md);
  };

  const handlePrintResumePdf = () => {
    const skillChips = draft.skills
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => `<span class="chip">${escapeHtml(s)}</span>`)
      .join("");

    const expHtml = (draft.experiences || [])
      .map((exp) => {
        const bullets = (exp.bullets || [])
          .filter(Boolean)
          .map((b) => `<li>${escapeHtml(b)}</li>`)
          .join("");
        const periodTag = exp.period ? ` <span style="font-weight:400;color:#64748b">· ${escapeHtml(exp.period)}</span>` : "";
        return `<h3>${escapeHtml(exp.title)}${periodTag}</h3><ul>${bullets}</ul>`;
      })
      .join("");

    printHtmlDocument(
      `${draft.fullName} — Resume`,
      `
      <h1>${escapeHtml(draft.fullName)}</h1>
      <div class="meta"><strong>${escapeHtml(draft.headline)}</strong><br/>${escapeHtml(draft.contact)}</div>
      <h2>Professional Summary</h2>
      <p>${escapeHtml(draft.summary)}</p>
      <h2>Technical Skills</h2>
      <div class="chips">${skillChips}</div>
      <h2>Experience &amp; Projects</h2>
      ${expHtml}
      <h2>Education</h2>
      <p>${escapeHtml(draft.education)}</p>
      `
    );
  };

  const handleExportAtsReport = () => {
    if (!result) return;
    const md = [
      `# ATS Resume Evaluation Report (${result.score}/100)`,
      "",
      "## Executive Summary",
      result.summary || "",
      "",
      "## Matched Skills",
      (result.matchedSkills || []).join(", "),
      "",
      "## Missing / Gap Skills",
      (result.missingSkills || []).join(", "),
      "",
      "## Actionable Improvements",
      ...(result.tips || []).map((t) => `- ${t}`),
      "",
      "## Quantified Bullet Rewrites",
      ...(result.bulletRewrites || []).map((b) => `- ~~${b.before}~~\n  - **Improved:** ${b.after}`),
    ].join("\n");
    downloadMarkdown("ats-resume-report.md", md);
  };

  return (
    <ToolLayout
      title="Resume Studio"
      fullBleed
      tabs={[
        { id: "analyze", label: "ATS analyzer" },
        { id: "editor", label: "Live editor" },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onOpenHistory={() => setHistoryOpen(true)}
      historyCount={history.items.length}
      rightActions={
        <select
          value={service}
          onChange={(e) => setService(e.target.value)}
          className="h-7 bg-[#121214] border border-white/[0.08] hover:border-white/[0.14] rounded-md px-2.5 text-[12px] text-[#ededed] focus:outline-none focus:border-[#3b82f6] transition-colors duration-150"
        >
          <option value="gemini">Gemini 2.0</option>
          <option value="openrouter">Meta Muse Ember (Free)</option>
          <option value="nemotron">NVIDIA Nemotron 3.5 (Free)</option>
          <option value="gemma4">Google Gemma 4 26B (Free)</option>
          <option value="ollama">Ollama (Local)</option>
        </select>
      }
    >
      {toastMsg && (
        <div className="text-xs text-[#ededed] bg-[#121214] border-b border-white/[0.07] px-5 py-2 flex items-center justify-between gap-3 shrink-0">
          <span className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
            {toastMsg}
          </span>
          <button
            type="button"
            onClick={() => setActiveTab("editor")}
            className="text-xs font-medium text-[#3b82f6] hover:text-[#60a5fa] inline-flex items-center gap-1 transition-colors duration-150"
          >
            Open editor
            <ArrowRight className="w-3 h-3" strokeWidth={1.5} />
          </button>
        </div>
      )}

      {activeTab === "analyze" && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.07] overflow-hidden">
          <div className="p-6 overflow-y-auto space-y-4">
            <label className="flex flex-col items-center justify-center gap-2 border border-dashed border-white/[0.14] hover:border-white/[0.24] rounded-lg p-5 cursor-pointer bg-[#0f0f10] transition-colors duration-150">
              <Upload className="w-5 h-5 text-[#85858b]" strokeWidth={1.5} />
              <span className="text-xs font-medium text-[#ededed]">
                {file ? file.name : "Upload resume (PDF or TXT)"}
              </span>
              <span className="text-[11px] text-[#85858b]">
                Max 10 MB · Parsed asynchronously on the server
              </span>
              <input
                type="file"
                accept=".pdf,.txt"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#a1a1a6]">Resume text</label>
              <textarea
                rows={5}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Or paste your resume text directly..."
                className="w-full bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-3 text-sm text-[#ededed] placeholder-[#55555c] focus:outline-none transition-colors duration-150"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#a1a1a6]">
                Target job description <span className="text-[#55555c] font-normal">(optional)</span>
              </label>
              <textarea
                rows={4}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste a target job description (e.g., AI Engineer, SDE-1) for skill-gap analysis..."
                className="w-full bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-3 text-sm text-[#ededed] placeholder-[#55555c] focus:outline-none transition-colors duration-150"
              />
            </div>

            {error && <p className="text-xs text-[#e5484d]">{error}</p>}

            <button
              type="button"
              onClick={() => handleAnalyze(null)}
              disabled={loading}
              className="w-full h-10 bg-[#ededed] hover:bg-white text-[#141415] font-medium rounded-lg text-sm inline-flex items-center justify-center gap-2 disabled:opacity-40 transition-colors duration-150"
            >
              <FileSearch className="w-4 h-4" strokeWidth={1.5} />
              {loading ? "Running ATS evaluation..." : "Analyze resume"}
            </button>
          </div>

          <div className="p-6 overflow-y-auto space-y-5">
            {!result ? (
              <div className="h-full flex flex-col items-center justify-center text-sm text-[#85858b] py-20 text-center max-w-sm mx-auto">
                <p className="text-[#a1a1a6] font-medium mb-1">No evaluation yet</p>
                <p className="text-xs text-[#85858b] leading-relaxed">
                  Upload or paste a resume to get a structured ATS score, matched and missing skills, and quantified bullet rewrites.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-white/[0.08]">
                  <div>
                    <p className="text-xs text-[#85858b]">ATS match score</p>
                    <p className="text-3xl font-medium tracking-tight text-[#ededed] tabular-nums mt-0.5">
                      {result.score}
                      <span className="text-sm font-normal text-[#85858b]"> / 100</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleExportAtsReport}
                      className="inline-flex items-center gap-1.5 h-8 text-xs font-medium px-3 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[#ededed] transition-colors duration-150"
                    >
                      <Download className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                      Export .md
                    </button>
                    {result.missingSkills?.length > 0 && (
                      <button
                        type="button"
                        onClick={sendGapsToRoadmap}
                        className="inline-flex items-center gap-1.5 h-8 text-xs font-medium px-3 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[#ededed] transition-colors duration-150"
                      >
                        <PlusCircle className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                        Add gaps to roadmap
                      </button>
                    )}
                  </div>
                </div>

                {result.summary && (
                  <p className="text-sm text-[#a1a1a6] leading-relaxed">{result.summary}</p>
                )}

                {(result.matchedSkills?.length > 0 || result.missingSkills?.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-[#0f0f10] border border-white/[0.06] rounded-lg p-3.5">
                      <p className="text-xs font-medium text-[#ededed] mb-2.5 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                        Matched skills
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {result.matchedSkills.map((s) => (
                          <span
                            key={s}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-[#4cc38a]/10 border border-[#4cc38a]/25 text-[#4cc38a]"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="bg-[#0f0f10] border border-white/[0.06] rounded-lg p-3.5">
                      <div className="flex items-center justify-between mb-2.5">
                        <p className="text-xs font-medium text-[#ededed] flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-[#e5a84b]" strokeWidth={1.5} />
                          Missing skills
                        </p>
                        {result.missingSkills?.length > 0 && (
                          <button
                            type="button"
                            onClick={addMissingSkillsToEditor}
                            className="text-[11px] text-[#3b82f6] hover:text-[#60a5fa] transition-colors duration-150"
                          >
                            + Add to editor
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {result.missingSkills.map((s) => (
                          <span
                            key={s}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[#a1a1a6]"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {result.tips?.length > 0 && (
                  <div>
                    <h3 className="text-xs font-medium text-[#85858b] mb-2">
                      Actionable improvements
                    </h3>
                    <ul className="space-y-1.5 text-sm text-[#ededed] list-disc pl-5">
                      {result.tips.map((tip, i) => (
                        <li key={i} className="leading-relaxed">
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.bulletRewrites?.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-medium text-[#85858b]">
                      Quantified bullet rewrites
                    </h3>
                    {result.bulletRewrites.map((b, i) => (
                      <div
                        key={i}
                        className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-3.5 text-xs space-y-2"
                      >
                        <p className="text-[#85858b] line-through">{b.before}</p>
                        <p className="text-[#ededed] leading-relaxed">{b.after}</p>
                        <button
                          type="button"
                          onClick={() => applyRewriteToEditor(b.after)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-md bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[#ededed] transition-colors duration-150"
                        >
                          <Plus className="w-3 h-3 text-[#3b82f6]" strokeWidth={1.5} />
                          Apply to editor
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === "editor" && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.07] overflow-hidden">
          <div className="p-6 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-medium text-[#ededed]">Resume fields</h2>
                <p className="text-[11px] text-[#85858b]">Auto-saved locally in your browser</p>
              </div>
              <button
                type="button"
                onClick={() => setDraft(DEFAULT_DRAFT)}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-[#0f0f10] hover:bg-[#232325] border border-white/[0.08] text-[11px] text-[#85858b] hover:text-[#ededed] transition-colors duration-150"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
                Reset template
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#85858b]">Full name</label>
                <input
                  value={draft.fullName}
                  onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                  placeholder="Full name"
                  className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none transition-colors duration-150"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#85858b]">Target role / headline</label>
                <input
                  value={draft.headline}
                  onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
                  placeholder="Target role or headline"
                  className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none transition-colors duration-150"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#85858b]">Contact line</label>
              <input
                value={draft.contact}
                onChange={(e) => setDraft({ ...draft, contact: e.target.value })}
                placeholder="Email · Phone · GitHub · LinkedIn"
                className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none transition-colors duration-150"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#85858b]">Summary</label>
              <textarea
                rows={3}
                value={draft.summary}
                onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                placeholder="Executive summary"
                className="w-full bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-3 text-xs text-[#ededed] focus:outline-none transition-colors duration-150"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#85858b]">Technical skills (comma-separated)</label>
              <input
                value={draft.skills}
                onChange={(e) => setDraft({ ...draft, skills: e.target.value })}
                placeholder="Skills (comma-separated)"
                className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none transition-colors duration-150"
              />
            </div>

            {/* Multi-entry Experience & Projects */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#a1a1a6]">
                  Experience &amp; projects ({(draft.experiences || []).length})
                </label>
                <button
                  type="button"
                  onClick={handleAddExperience}
                  className="inline-flex items-center gap-1 text-xs text-[#3b82f6] hover:text-[#60a5fa] transition-colors duration-150"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Add project / role
                </button>
              </div>

              {(draft.experiences || []).map((exp, expIdx) => (
                <div
                  key={exp.id}
                  className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-3.5 space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      value={exp.title}
                      onChange={(e) => handleUpdateExperience(exp.id, { title: e.target.value })}
                      placeholder="Project or role title"
                      className="flex-1 h-8 bg-[#19191b] border border-white/[0.08] focus:border-[#3b82f6] rounded-md px-2.5 text-xs text-[#ededed] focus:outline-none"
                    />
                    <input
                      value={exp.period || ""}
                      onChange={(e) => handleUpdateExperience(exp.id, { period: e.target.value })}
                      placeholder="2025 – 2026"
                      className="w-28 h-8 bg-[#19191b] border border-white/[0.08] focus:border-[#3b82f6] rounded-md px-2.5 text-xs text-[#ededed] focus:outline-none"
                    />
                    {(draft.experiences || []).length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveExperience(exp.id)}
                        className="p-1.5 text-[#85858b] hover:text-[#e5484d] transition-colors duration-150"
                        aria-label={`Remove entry ${expIdx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>

                  {(exp.bullets || []).map((b, bIdx) => (
                    <div key={bIdx} className="flex gap-2">
                      <textarea
                        rows={2}
                        value={b}
                        onChange={(e) => {
                          const nextBullets = [...exp.bullets];
                          nextBullets[bIdx] = e.target.value;
                          handleUpdateExperience(exp.id, { bullets: nextBullets });
                        }}
                        placeholder="Quantified achievement bullet..."
                        className="flex-1 bg-[#19191b] border border-white/[0.08] focus:border-[#3b82f6] rounded-md p-2 text-xs text-[#ededed] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateExperience(exp.id, {
                            bullets: exp.bullets.filter((_, i) => i !== bIdx),
                          })
                        }
                        className="p-1.5 text-[#85858b] hover:text-[#e5484d] transition-colors duration-150"
                        aria-label="Remove bullet"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateExperience(exp.id, { bullets: [...(exp.bullets || []), ""] })
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-[#85858b] hover:text-[#ededed] transition-colors duration-150"
                  >
                    <Plus className="w-3 h-3" strokeWidth={1.5} />
                    Add bullet
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#85858b]">Education</label>
              <input
                value={draft.education}
                onChange={(e) => setDraft({ ...draft, education: e.target.value })}
                placeholder="Education"
                className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none transition-colors duration-150"
              />
            </div>
          </div>

          <div className="p-6 overflow-y-auto space-y-3 bg-[#09090a]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono text-[#85858b]">Live printable sheet</span>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleScoreLiveDraft}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[#ededed] transition-colors duration-150"
                >
                  <FileSearch className="w-3.5 h-3.5 text-[#3b82f6]" strokeWidth={1.5} />
                  Score live draft
                </button>
                <button
                  type="button"
                  onClick={handleDownloadResumeMd}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[#ededed] transition-colors duration-150"
                >
                  <Download className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                  Markdown
                </button>
                <button
                  type="button"
                  onClick={handlePrintResumePdf}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-xs font-medium bg-[#ededed] hover:bg-white text-[#141415] transition-colors duration-150"
                >
                  <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Print / PDF
                </button>
              </div>
            </div>

            <div className="bg-white text-zinc-900 rounded-xl p-8 border border-white/[0.12] space-y-4 min-h-[540px]">
              <div className="border-b border-zinc-900 pb-3">
                <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">
                  {draft.fullName}
                </h2>
                <p className="text-sm font-medium text-zinc-700">{draft.headline}</p>
                <p className="text-xs text-zinc-500 mt-0.5">{draft.contact}</p>
              </div>

              <div>
                <h3 className="text-[11px] font-semibold text-zinc-500 mb-1">Summary</h3>
                <p className="text-xs leading-relaxed text-zinc-800">{draft.summary}</p>
              </div>

              <div>
                <h3 className="text-[11px] font-semibold text-zinc-500 mb-1.5">
                  Technical Skills
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {draft.skills
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((s) => (
                      <span
                        key={s}
                        className="text-[11px] px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-zinc-800"
                      >
                        {s}
                      </span>
                    ))}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-[11px] font-semibold text-zinc-500">
                  Experience &amp; Projects
                </h3>
                {(draft.experiences || []).map((exp) => (
                  <div key={exp.id}>
                    <div className="flex items-baseline justify-between gap-2 mb-1">
                      <p className="text-xs font-semibold text-zinc-900">{exp.title}</p>
                      {exp.period && (
                        <span className="text-[11px] text-zinc-500 shrink-0">{exp.period}</span>
                      )}
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-zinc-800 leading-relaxed">
                      {(exp.bullets || []).filter(Boolean).map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="text-[11px] font-semibold text-zinc-500 mb-1">Education</h3>
                <p className="text-xs text-zinc-800">{draft.education}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Resume analysis history"
        items={history.items}
        loading={history.loading}
        onSearch={(q) => history.fetchHistory(q)}
        onSelect={(item) => {
          setResult(item.output_payload || null);
          setActiveTab("analyze");
        }}
        onDelete={history.deleteEntry}
        onClearAll={history.clearAll}
      />
    </ToolLayout>
  );
}
