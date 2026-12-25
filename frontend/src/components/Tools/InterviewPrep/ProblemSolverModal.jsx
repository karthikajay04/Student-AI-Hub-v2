import React, { useEffect, useState } from "react";
import {
  X,
  ExternalLink,
  Play,
  CheckCircle2,
  XCircle,
  Code2,
  RotateCcw,
} from "lucide-react";
import { apiClient } from "../../../api";
import { runCodeInSandbox } from "../../../utils/codeSandbox";

const LANGUAGES = [
  { id: "javascript", label: "JavaScript" },
  { id: "python", label: "Python" },
  { id: "java", label: "Java" },
  { id: "cpp", label: "C++" },
];

function draftKey(problemId, lang) {
  return `blind75_draft:${problemId}:${lang}`;
}

function loadDraftOrStarter(problem, lang) {
  try {
    const saved = localStorage.getItem(draftKey(problem.id, lang));
    if (saved !== null) return saved;
  } catch {}
  return problem.starterTemplates?.[lang] || "";
}

export default function ProblemSolverModal({
  open,
  onClose,
  moduleId,
  problem,
  service = "nemotron",
  onVerifiedSuccess,
}) {
  const [language, setLanguage] = useState("javascript");
  const [code, setCode] = useState("");
  const [testResults, setTestResults] = useState(null);
  const [running, setRunning] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verdict, setVerdict] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !problem) return;
    setLanguage("javascript");
    setCode(loadDraftOrStarter(problem, "javascript"));
    setTestResults(null);
    setVerdict(null);
    setError("");
  }, [open, problem?.id]);

  useEffect(() => {
    if (!open || !problem) return;
    try {
      localStorage.setItem(draftKey(problem.id, language), code);
    } catch {}
  }, [open, problem?.id, language, code]);

  if (!open || !problem) return null;

  const handleLanguageChange = (lang) => {
    setLanguage(lang);
    setCode(loadDraftOrStarter(problem, lang));
    setTestResults(null);
    setVerdict(null);
  };

  const handleResetStarter = () => {
    const starter = problem.starterTemplates?.[language] || "";
    setCode(starter);
    try {
      localStorage.removeItem(draftKey(problem.id, language));
    } catch {}
    setTestResults(null);
  };

  const handleRunTests = async () => {
    if (language !== "javascript") {
      setTestResults({
        ok: false,
        error: `Local browser sandbox runs JavaScript. Use Submit & verify to evaluate ${language.toUpperCase()} code.`,
      });
      return;
    }
    setRunning(true);
    const res = await runCodeInSandbox({
      code,
      functionName: problem.functionName,
      testCases: problem.testCases || [],
      timeoutMs: 2000,
    });
    setTestResults(res);
    setRunning(false);
  };

  const handleSubmitVerify = async () => {
    setVerifying(true);
    setError("");
    setVerdict(null);
    try {
      let latestTests = testResults;
      if (language === "javascript" && problem.testCases?.length > 0 && !latestTests) {
        latestTests = await runCodeInSandbox({
          code,
          functionName: problem.functionName,
          testCases: problem.testCases,
          timeoutMs: 2000,
        });
        setTestResults(latestTests);
      }

      const res = await apiClient.post("/api/interview/practice/verify", {
        moduleId,
        problemId: problem.id,
        language,
        code,
        testResults: latestTests?.ok ? latestTests : null,
        service,
      });

      setVerdict(res.data);
      if (res.data.verdict === "ACCEPTED") {
        onVerifiedSuccess?.(moduleId, res.data.solvedProblems);
      }
    } catch (err) {
      setError(err.response?.data?.error || "Verification failed. Check your API key in Profile.");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="paper-theme fixed inset-0 z-50 bg-[#171717]/40 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl h-[86vh] bg-[#f8f7f3] border border-[#d9d6d0] rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-[#19191b]">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Code2 className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
            <h2 className="text-sm font-medium text-[#ededed]">{problem.title}</h2>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                problem.difficulty === "Hard"
                  ? "bg-[#e5484d]/15 text-[#e5484d]"
                  : problem.difficulty === "Medium"
                  ? "bg-[#e5a84b]/15 text-[#e5a84b]"
                  : "bg-[#4cc38a]/15 text-[#4cc38a]"
              }`}
            >
              {problem.difficulty}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-[#0f0f10] border border-white/[0.06] text-[#a1a1a6]">
              {problem.pattern}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={problem.leetcodeUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[#ededed] text-xs font-medium transition-colors duration-150"
            >
              Solve on LeetCode
              <ExternalLink className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            </a>
            <button
              onClick={onClose}
              aria-label="Close solver"
              className="p-1.5 rounded-lg text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors duration-150"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 overflow-hidden">
          <div className="p-5 overflow-y-auto border-b lg:border-b-0 lg:border-r border-white/[0.08] space-y-4">
            <div>
              <h3 className="text-xs font-medium text-[#85858b] mb-2">Problem statement</h3>
              <p className="text-sm text-[#ededed] leading-relaxed">{problem.description}</p>
            </div>

            {problem.examples?.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-medium text-[#85858b]">Examples</h3>
                {problem.examples.map((ex, i) => (
                  <div
                    key={i}
                    className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-3 font-mono text-xs space-y-1"
                  >
                    <p className="text-[#ededed]">
                      <span className="text-[#85858b]">Input: </span>
                      {ex.input}
                    </p>
                    <p className="text-[#4cc38a]">
                      <span className="text-[#85858b]">Output: </span>
                      {ex.output}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {verdict && (
              <div
                className={`rounded-lg border p-4 space-y-2 bg-[#19191b] ${
                  verdict.verdict === "ACCEPTED"
                    ? "border-[#4cc38a]/35"
                    : "border-[#e5484d]/35"
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`text-xs font-medium inline-flex items-center gap-1.5 ${
                      verdict.verdict === "ACCEPTED" ? "text-[#4cc38a]" : "text-[#e5484d]"
                    }`}
                  >
                    {verdict.verdict === "ACCEPTED" ? (
                      <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                    ) : (
                      <XCircle className="w-4 h-4" strokeWidth={1.5} />
                    )}
                    {verdict.verdict === "ACCEPTED"
                      ? "Accepted — marked complete and streak updated"
                      : "Needs fix — not marked complete yet"}
                  </span>
                  <span className="text-[11px] font-mono text-[#a1a1a6]">
                    Time {verdict.timeComplexity} · Space {verdict.spaceComplexity}
                  </span>
                </div>
                <p className="text-xs text-[#a1a1a6] leading-relaxed">{verdict.feedback}</p>
                {verdict.edgeCaseIssues?.length > 0 && (
                  <ul className="list-disc pl-4 text-xs text-[#e5a84b] space-y-0.5">
                    {verdict.edgeCaseIssues.map((iss, i) => (
                      <li key={i}>{iss}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {error && (
              <div className="text-xs text-[#e5484d] bg-[#19191b] border border-[#e5484d]/30 rounded-lg p-3">
                {error}
              </div>
            )}
          </div>

          <div className="flex flex-col overflow-hidden bg-[#0f0f10]">
            <div className="px-4 py-2.5 border-b border-white/[0.08] bg-[#19191b] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-[#0f0f10] border border-white/[0.08] rounded-lg p-0.5">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => handleLanguageChange(l.id)}
                    className={`h-7 px-2.5 rounded-md text-[11px] font-medium transition-colors duration-150 ${
                      language === l.id
                        ? "bg-[#232325] text-[#ededed]"
                        : "text-[#85858b] hover:text-[#ededed]"
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetStarter}
                  title="Reset to starter template"
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#0f0f10] hover:bg-[#232325] border border-white/[0.08] text-xs text-[#85858b] hover:text-[#ededed] transition-colors duration-150"
                >
                  <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
                  Reset
                </button>
                {problem.testCases?.length > 0 && (
                  <button
                    onClick={handleRunTests}
                    disabled={running}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-[#ededed] transition-colors duration-150"
                  >
                    <Play className="w-3 h-3 text-[#4cc38a]" strokeWidth={1.5} />
                    {running ? "Running..." : "Run tests"}
                  </button>
                )}
                <button
                  onClick={handleSubmitVerify}
                  disabled={verifying || !code.trim()}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-40 text-xs font-medium text-[#141415] transition-colors duration-150"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {verifying ? "Verifying..." : "Submit & verify"}
                </button>
              </div>
            </div>

            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              onKeyDown={(e) => {
                if (e.key === "Tab") {
                  e.preventDefault();
                  const s = e.target.selectionStart;
                  const end = e.target.selectionEnd;
                  setCode(code.slice(0, s) + "  " + code.slice(end));
                  setTimeout(() => {
                    e.target.selectionStart = e.target.selectionEnd = s + 2;
                  }, 0);
                }
              }}
              placeholder="Write your solution here (or paste your accepted LeetCode code for AI verification)..."
              className="code-surface flex-1 w-full bg-[#171717] p-4 text-sm font-mono text-[#f8f7f3] placeholder-[#74716c] focus:outline-none resize-none leading-relaxed"
            />

            {testResults && (
              <div className="border-t border-white/[0.08] bg-[#19191b] p-3 max-h-48 overflow-y-auto space-y-2">
                {!testResults.ok ? (
                  <p className="text-xs text-[#e5a84b] font-mono">{testResults.error}</p>
                ) : (
                  <>
                    <p
                      className={`text-xs font-medium tabular-nums ${
                        testResults.passed === testResults.total
                          ? "text-[#4cc38a]"
                          : "text-[#e5484d]"
                      }`}
                    >
                      Sandbox tests: {testResults.passed}/{testResults.total} passed (
                      {testResults.totalRuntimeMs} ms)
                    </p>
                    <div className="space-y-1.5">
                      {testResults.cases.map((tc) => (
                        <div
                          key={tc.index}
                          className={`text-[11px] font-mono px-2.5 py-1.5 rounded border space-y-1 ${
                            tc.passed
                              ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a]"
                              : "bg-[#e5484d]/10 border-[#e5484d]/25 text-[#fecaca]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5">
                              {tc.passed ? (
                                <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} />
                              ) : (
                                <XCircle className="w-3 h-3 text-[#e5484d]" strokeWidth={1.5} />
                              )}
                              {tc.label} {tc.hidden ? "(Hidden)" : ""}
                            </span>
                            <span className="text-[10px] opacity-75 tabular-nums">
                              {tc.runtimeMs}ms
                            </span>
                          </div>
                          {!tc.passed && !tc.hidden && (
                            <div className="text-[10px] text-[#a1a1a6] pl-4 space-y-0.5">
                              {tc.error ? (
                                <p className="text-[#e5484d]">Error: {tc.error}</p>
                              ) : (
                                <>
                                  <p>Expected: {JSON.stringify(tc.expected)}</p>
                                  <p>Actual: {JSON.stringify(tc.actual)}</p>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
