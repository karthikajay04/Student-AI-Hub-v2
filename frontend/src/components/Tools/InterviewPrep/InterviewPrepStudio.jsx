import React, { useEffect, useState } from "react";
import {
  BookOpenCheck,
  TerminalSquare,
  Building2,
  BarChart3,
  Play,
} from "lucide-react";
import { apiClient } from "../../../api";
import ToolLayout from "../shared/ToolLayout";
import HistoryDrawer from "../shared/HistoryDrawer";
import MasterySheetsView from "./MasterySheetsView";
import InterviewRoom from "./InterviewRoom";
import ReadinessAnalytics from "./ReadinessAnalytics";
import ProblemSolverModal from "./ProblemSolverModal";

const ROLES = ["SDE-1", "Backend Engineer", "Full-Stack Engineer", "AI Engineer"];

export default function InterviewPrepStudio() {
  const [activeTab, setActiveTab] = useState("sheets");
  const [service, setService] = useState("nemotron");
  const [selectedCompany, setSelectedCompany] = useState("amazon");
  const [selectedRole, setSelectedRole] = useState("SDE-1");
  const [selectedMode, setSelectedMode] = useState("dsa");
  const [customCompany, setCustomCompany] = useState("");
  const [customJd, setCustomJd] = useState("");

  const [sheets, setSheets] = useState({
    dsa: [],
    systemDesign: [],
    companies: [],
    blind75Joined: false,
    streak: null,
  });
  const [joiningSheet, setJoiningSheet] = useState(false);
  const [solverTarget, setSolverTarget] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [unlockedNextModule, setUnlockedNextModule] = useState(null);

  const [startingModuleId, setStartingModuleId] = useState("");
  const [sending, setSending] = useState(false);
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);

  const loadAll = async () => {
    try {
      const [sheetsRes, analyticsRes, sessionsRes] = await Promise.all([
        apiClient.get("/api/interview/sheets"),
        apiClient.get("/api/interview/analytics"),
        apiClient.get("/api/interview/sessions"),
      ]);
      setSheets(sheetsRes.data);
      setAnalytics(analyticsRes.data);
      setSessions(sessionsRes.data.sessions || []);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load Interview Prep Studio.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleJoinBlind75 = async () => {
    setJoiningSheet(true);
    try {
      await apiClient.post("/api/interview/sheets/join", { sheetId: "blind-75" });
      await loadAll();
    } catch {
      setError("Failed to join Blind 75 contest.");
    } finally {
      setJoiningSheet(false);
    }
  };

  const handleToggleProblem = async (moduleId, problemId) => {
    try {
      const res = await apiClient.post("/api/interview/practice/toggle", {
        moduleId,
        problemId,
      });
      const updateTrack = (arr) =>
        arr.map((m) =>
          m.id === moduleId ? { ...m, solvedProblems: res.data.solvedProblems } : m
        );
      setSheets((prev) => ({
        ...prev,
        dsa: updateTrack(prev.dsa),
        systemDesign: updateTrack(prev.systemDesign),
      }));
    } catch (err) {
      console.error("Toggle problem error:", err);
    }
  };

  const handleStartGatekeeper = async (mod) => {
    setStartingModuleId(mod.id);
    setError("");
    setUnlockedNextModule(null);
    try {
      const res = await apiClient.post("/api/interview/sessions", {
        mode: mod.track,
        moduleId: mod.id,
        company: selectedCompany,
        role: selectedRole,
        service,
      });
      setActiveSession(res.data.session);
      setActiveTab("room");
      loadAll();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to start gatekeeper interview.");
    } finally {
      setStartingModuleId("");
    }
  };

  const handleStartCompanyMock = async () => {
    setStartingModuleId("company-mock");
    setError("");
    setUnlockedNextModule(null);
    try {
      const res = await apiClient.post("/api/interview/sessions", {
        mode: selectedMode,
        moduleId: "",
        company: selectedCompany,
        role: selectedRole,
        service,
      });
      setActiveSession(res.data.session);
      setActiveTab("room");
      loadAll();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to start company mock interview.");
    } finally {
      setStartingModuleId("");
    }
  };

  const handleSendTurn = async ({ message, code, diagram, testResults, requestHint }) => {
    if (!activeSession) return;
    setSending(true);
    setError("");
    try {
      const res = await apiClient.post(`/api/interview/sessions/${activeSession.id}/turn`, {
        message,
        code,
        diagram,
        testResults,
        requestHint,
        service,
      });
      setActiveSession(res.data.session);
    } catch (err) {
      setError(err.response?.data?.error || "Interview turn failed. Check your API key in Profile.");
    } finally {
      setSending(false);
    }
  };

  const handleGrade = async ({ code, diagram, testResults, elapsedSeconds }) => {
    if (!activeSession) return;
    setGrading(true);
    setError("");
    try {
      const res = await apiClient.post(`/api/interview/sessions/${activeSession.id}/grade`, {
        code,
        diagram,
        testResults,
        elapsedSeconds,
        service,
      });
      setActiveSession((prev) => ({
        ...prev,
        status: res.data.scorecard.verdict === "PASS" ? "passed" : "revise",
        scorecard: res.data.scorecard,
      }));
      setUnlockedNextModule(res.data.unlockedNextModule || null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.error || "Grading failed. Check your API key in Profile.");
    } finally {
      setGrading(false);
    }
  };

  const handleSimulateScale = async (diagram, targetRps = 50000) => {
    if (!activeSession) return null;
    const res = await apiClient.post(`/api/interview/sessions/${activeSession.id}/simulate`, {
      diagram,
      targetRps,
    });
    return res.data.report;
  };

  const handleStartCustomJd = async () => {
    if (!customJd.trim()) {
      setError("Paste a job description first.");
      return;
    }
    setStartingModuleId("custom-jd");
    setError("");
    setUnlockedNextModule(null);
    try {
      const res = await apiClient.post("/api/interview/custom-jd", {
        jobDescription: customJd.trim(),
        companyName: customCompany.trim() || "Target Company",
        role: selectedRole,
        mode: selectedMode,
        service,
      });
      setActiveSession(res.data.session);
      setActiveTab("room");
      loadAll();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to generate custom JD interview.");
    } finally {
      setStartingModuleId("");
    }
  };

  const handleOpenPastSession = async (item) => {
    try {
      const res = await apiClient.get(`/api/interview/sessions/${item.id}`);
      setActiveSession(res.data.session);
      setUnlockedNextModule(null);
      setActiveTab("room");
    } catch (err) {
      console.error("Open session error:", err);
    }
  };

  const activeCompanyObj =
    sheets.companies.find((c) => c.id === selectedCompany) || sheets.companies[0];

  const historyDrawerItems = sessions.map((s) => ({
    id: s.id,
    tool_type: s.mode,
    title: `${s.company?.toUpperCase()} (${s.role}) · ${
      s.scorecard?.overallScore != null
        ? `${s.scorecard.verdict} ${s.scorecard.overallScore}/100`
        : s.status
    }`,
    provider: s.module_id || s.mode,
    created_at: s.created_at,
  }));

  return (
    <ToolLayout
      title="Interview Prep"
      theme="paper"
      tabs={[
        { id: "sheets", label: "Mastery sheets" },
        { id: "room", label: "Interview room" },
        { id: "company", label: "Company & role" },
        { id: "analytics", label: "Start vs. now" },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onOpenHistory={() => setHistoryOpen(true)}
      historyCount={sessions.length}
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
      {error && (
        <div className="bg-[#19191b] border border-[#e5484d]/30 text-[#e5484d] rounded-lg px-4 py-3 text-xs">
          {error}
        </div>
      )}

      {activeTab === "sheets" && (
        <MasterySheetsView
          dsaModules={sheets.dsa}
          sdModules={sheets.systemDesign}
          blind75Joined={sheets.blind75Joined}
          streak={sheets.streak}
          onJoinBlind75={handleJoinBlind75}
          joining={joiningSheet}
          onOpenProblemSolver={(moduleId, problem) => setSolverTarget({ moduleId, problem })}
          onToggleProblem={handleToggleProblem}
          onStartGatekeeper={handleStartGatekeeper}
          startingModuleId={startingModuleId}
        />
      )}

      {activeTab === "room" && (
        <InterviewRoom
          session={activeSession}
          onSendTurn={handleSendTurn}
          onGrade={handleGrade}
          onSimulateScale={handleSimulateScale}
          sending={sending}
          grading={grading}
          unlockedNextModule={unlockedNextModule}
          onBackToSheets={() => setActiveTab("sheets")}
        />
      )}

      {activeTab === "company" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-5">
            <div>
              <h2 className="text-base font-medium text-[#ededed]">
                Configure company and role mock round
              </h2>
              <p className="text-xs text-[#85858b] mt-0.5">
                Calibrates follow-up probes and rubric scoring to the selected company pattern.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs text-[#85858b]">Target company</label>
                <select
                  value={selectedCompany}
                  onChange={(e) => setSelectedCompany(e.target.value)}
                  className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none"
                >
                  {sheets.companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-[#85858b]">Target role</label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-[#85858b]">Round type</label>
                <select
                  value={selectedMode}
                  onChange={(e) => setSelectedMode(e.target.value)}
                  className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none"
                >
                  <option value="dsa">DSA coding round</option>
                  <option value="system_design">System design round</option>
                  <option value="behavioral">Behavioral / bar raiser</option>
                </select>
              </div>
            </div>

            <button
              onClick={handleStartCompanyMock}
              disabled={startingModuleId === "company-mock"}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-40 text-[#141415] text-xs font-medium transition-colors duration-150"
            >
              <Play className="w-3.5 h-3.5" strokeWidth={1.5} />
              {startingModuleId === "company-mock"
                ? "Launching mock interview..."
                : `Launch ${activeCompanyObj?.name || ""} ${selectedRole} interview`}
            </button>

            <div className="pt-5 border-t border-white/[0.08] space-y-3">
              <div>
                <h3 className="text-sm font-medium text-[#ededed]">
                  Custom job description generator
                </h3>
                <p className="text-xs text-[#85858b] mt-0.5">
                  Synthesizes a bespoke {selectedMode.replace("_", " ")} interview directly from a real JD.
                </p>
              </div>
              <input
                type="text"
                value={customCompany}
                onChange={(e) => setCustomCompany(e.target.value)}
                placeholder="Company name (e.g., Stripe, Razorpay, OpenAI)"
                className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none transition-colors duration-150"
              />
              <textarea
                rows={4}
                value={customJd}
                onChange={(e) => setCustomJd(e.target.value)}
                placeholder="Paste the job description requirements here..."
                className="w-full bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none transition-colors duration-150"
              />
              <button
                onClick={handleStartCustomJd}
                disabled={startingModuleId === "custom-jd" || !customJd.trim()}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.1] disabled:opacity-40 text-[#ededed] text-xs font-medium transition-colors duration-150"
              >
                <Play className="w-3.5 h-3.5 text-[#3b82f6]" strokeWidth={1.5} />
                {startingModuleId === "custom-jd"
                  ? "Generating custom interview..."
                  : "Generate custom JD interview"}
              </button>
            </div>
          </div>

          {activeCompanyObj && (
            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-3">
              <span className="text-xs font-mono text-[#85858b]">Company pattern rubric</span>
              <h3 className="text-base font-medium text-[#ededed]">{activeCompanyObj.name}</h3>
              <p className="text-xs text-[#a1a1a6] leading-relaxed">{activeCompanyObj.focus}</p>
              <div className="pt-3 border-t border-white/[0.08]">
                <p className="text-xs font-medium text-[#85858b] mb-2">
                  Evaluation signals
                </p>
                <ul className="space-y-1.5 text-xs text-[#ededed] list-disc pl-4">
                  {(activeCompanyObj.barCriteria || []).map((c, i) => (
                    <li key={i} className="leading-relaxed">
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "analytics" && <ReadinessAnalytics analytics={analytics} />}

      <ProblemSolverModal
        open={Boolean(solverTarget)}
        onClose={() => setSolverTarget(null)}
        moduleId={solverTarget?.moduleId}
        problem={solverTarget?.problem}
        service={service}
        onVerifiedSuccess={() => loadAll()}
      />

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Past mock interviews"
        items={historyDrawerItems}
        onSelect={handleOpenPastSession}
      />
    </ToolLayout>
  );
}
