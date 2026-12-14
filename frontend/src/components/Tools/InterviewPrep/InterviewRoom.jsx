import React, { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  Send,
  Lightbulb,
  Flag,
  Bot,
  User,
  Plus,
  Link2,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Award,
  Code2,
  Layers,
  Play,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Clock,
  Activity,
  Download,
} from "lucide-react";
import { runCodeInSandbox } from "../../../utils/codeSandbox";
import { useVoiceInterview } from "../../../hooks/useVoiceInterview";
import {
  downloadMarkdown,
  formatScorecardMarkdown,
} from "../../../utils/exportReport";

const PHASES = [
  { id: "CLARIFICATION", label: "Clarification" },
  { id: "APPROACH", label: "Approach" },
  { id: "IMPLEMENTATION", label: "Implementation" },
  { id: "COMPLEXITY", label: "Complexity" },
  { id: "READY_TO_GRADE", label: "Ready to grade" },
];

const ARCH_COMPONENTS = [
  { type: "client", label: "Client / Browser" },
  { type: "cdn", label: "CDN" },
  { type: "lb", label: "Load Balancer" },
  { type: "api", label: "API Server" },
  { type: "cache", label: "Redis Cache" },
  { type: "db", label: "Postgres / NoSQL DB" },
  { type: "queue", label: "Message Queue (Kafka)" },
  { type: "storage", label: "Object Storage (S3)" },
];

const INTERVIEW_DURATION_SEC = 45 * 60;

function formatTimer(sec) {
  const clamped = Math.max(0, sec);
  const m = String(Math.floor(clamped / 60)).padStart(2, "0");
  const s = String(clamped % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export default function InterviewRoom({
  session,
  onSendTurn,
  onGrade,
  onSimulateScale,
  sending,
  grading,
  unlockedNextModule,
  onBackToSheets,
}) {
  const [message, setMessage] = useState("");
  const [code, setCode] = useState(session?.code_snapshot || "");
  const [diagram, setDiagram] = useState(
    session?.diagram_json?.nodes ? session.diagram_json : { nodes: [], edges: [] }
  );
  const [connectFrom, setConnectFrom] = useState(null);

  const [testResults, setTestResults] = useState(null);
  const [runningTests, setRunningTests] = useState(false);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [scaleReport, setScaleReport] = useState(null);
  const [simulating, setSimulating] = useState(false);

  const chatEndRef = useRef(null);
  const lastSpokenIdxRef = useRef(-1);

  const voice = useVoiceInterview({
    onTranscript: (spoken) => {
      setMessage((prev) => (prev ? `${prev} ${spoken}` : spoken));
    },
  });

  const isCompleted = session && session.status !== "active" && session.scorecard;

  useEffect(() => {
    setCode(session?.code_snapshot || "");
    setDiagram(session?.diagram_json?.nodes ? session.diagram_json : { nodes: [], edges: [] });
    setTestResults(null);
    setScaleReport(null);
    setElapsedSeconds(session?.elapsed_seconds || 0);
    lastSpokenIdxRef.current = -1;
  }, [session?.id]);

  useEffect(() => {
    if (!session || isCompleted) return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [session?.id, isCompleted]);

  useEffect(() => {
    const msgs = session?.messages || [];
    if (!msgs.length) return;
    const lastIdx = msgs.length - 1;
    const last = msgs[lastIdx];
    if (last?.role === "interviewer" && lastIdx !== lastSpokenIdxRef.current) {
      lastSpokenIdxRef.current = lastIdx;
      voice.speak(last.content);
    }
  }, [session?.messages?.length, voice.autoSpeak]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session?.messages?.length, sending]);

  if (!session) {
    return (
      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-12 text-center space-y-3">
        <p className="text-sm font-medium text-[#ededed]">No active interview session</p>
        <p className="text-xs text-[#85858b] max-w-md mx-auto leading-relaxed">
          Start a checkpoint gatekeeper from Mastery sheets or configure a Company / Custom JD mock round to enter the Interview Room.
        </p>
        <button
          onClick={onBackToSheets}
          className="h-8 px-3.5 rounded-lg bg-[#ededed] hover:bg-white text-xs font-medium text-[#141415] transition-colors duration-150"
        >
          Open mastery sheets
        </button>
      </div>
    );
  }

  const remainingSec = Math.max(0, INTERVIEW_DURATION_SEC - elapsedSeconds);
  const currentPhaseIdx = Math.max(
    0,
    PHASES.findIndex((p) => p.id === (session.current_phase || "CLARIFICATION"))
  );

  const handleRunTests = async () => {
    const meta = session.gatekeeperMeta;
    setRunningTests(true);
    const res = await runCodeInSandbox({
      code,
      functionName: meta?.functionName,
      testCases: meta?.testCases || [],
      timeoutMs: 2000,
    });
    setTestResults(res);
    setRunningTests(false);
  };

  const handleRunScaleSimulation = async () => {
    if (!onSimulateScale) return;
    setSimulating(true);
    try {
      const report = await onSimulateScale(diagram, 50000);
      setScaleReport(report);
    } finally {
      setSimulating(false);
    }
  };

  const handleAddNode = (comp) => {
    const count = diagram.nodes.filter((n) => n.type === comp.type).length + 1;
    const newNode = {
      id: `${comp.type}-${Date.now()}`,
      type: comp.type,
      label: count > 1 ? `${comp.label} #${count}` : comp.label,
    };
    setDiagram((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setScaleReport(null);
  };

  const handleNodeClick = (nodeId) => {
    if (!connectFrom) {
      setConnectFrom(nodeId);
      return;
    }
    if (connectFrom === nodeId) {
      setConnectFrom(null);
      return;
    }
    const exists = diagram.edges.some((e) => e.from === connectFrom && e.to === nodeId);
    if (!exists) {
      const fromLabel = diagram.nodes.find((n) => n.id === connectFrom)?.label || connectFrom;
      const toLabel = diagram.nodes.find((n) => n.id === nodeId)?.label || nodeId;
      setDiagram((prev) => ({
        ...prev,
        edges: [...prev.edges, { from: connectFrom, to: nodeId, fromLabel, toLabel }],
      }));
      setScaleReport(null);
    }
    setConnectFrom(null);
  };

  const handleRemoveNode = (nodeId) => {
    setDiagram((prev) => ({
      nodes: prev.nodes.filter((n) => n.id !== nodeId),
      edges: prev.edges.filter((e) => e.from !== nodeId && e.to !== nodeId),
    }));
    setScaleReport(null);
    if (connectFrom === nodeId) setConnectFrom(null);
  };

  const handleSubmit = (e, requestHint = false) => {
    e?.preventDefault();
    if ((!message.trim() && !requestHint) || sending || isCompleted) return;
    onSendTurn({
      message: message.trim(),
      code,
      diagram,
      testResults: testResults?.ok ? testResults : null,
      requestHint,
    });
    if (!requestHint) setMessage("");
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {PHASES.map((phase, idx) => (
            <span
              key={phase.id}
              className={`text-[11px] px-2.5 py-1 rounded-md border inline-flex items-center gap-1.5 ${
                idx < currentPhaseIdx
                  ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a]"
                  : idx === currentPhaseIdx
                  ? "bg-[#232325] border-[#3b82f6]/50 text-[#ededed]"
                  : "bg-[#0f0f10] border-white/[0.06] text-[#55555c]"
              }`}
            >
              <span className="font-mono text-[10px] tabular-nums">
                {String(idx + 1).padStart(2, "0")}
              </span>
              {phase.label}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`text-xs font-mono tabular-nums px-2.5 py-1 rounded-md border inline-flex items-center gap-1.5 ${
              remainingSec <= 180
                ? "bg-[#e5484d]/10 border-[#e5484d]/30 text-[#e5484d]"
                : remainingSec <= 600
                ? "bg-[#e5a84b]/10 border-[#e5a84b]/30 text-[#e5a84b]"
                : "bg-[#0f0f10] border-white/[0.08] text-[#ededed]"
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
            {formatTimer(remainingSec)}
          </span>

          {voice.ttsSupported && (
            <button
              type="button"
              onClick={() => voice.setAutoSpeak((v) => !v)}
              title="Toggle AI interviewer voice"
              className={`h-7 px-2 rounded-md border text-xs inline-flex items-center transition-colors duration-150 ${
                voice.autoSpeak
                  ? "bg-[#3b82f6]/15 border-[#3b82f6]/40 text-[#93c5fd]"
                  : "bg-[#0f0f10] border-white/[0.08] text-[#85858b] hover:text-[#ededed]"
              }`}
            >
              {voice.autoSpeak ? (
                <Volume2 className="w-3.5 h-3.5" strokeWidth={1.5} />
              ) : (
                <VolumeX className="w-3.5 h-3.5" strokeWidth={1.5} />
              )}
            </button>
          )}

          <span className="text-xs px-2.5 py-1 rounded-md bg-[#0f0f10] border border-white/[0.08] text-[#a1a1a6] capitalize">
            {session.company} · {session.role}
          </span>
          <span className="text-xs font-mono tabular-nums px-2.5 py-1 rounded-md bg-[#0f0f10] border border-white/[0.08] text-[#a1a1a6]">
            Hints: {session.hints_used || 0}
          </span>

          {!isCompleted && (
            <button
              onClick={() =>
                onGrade({
                  code,
                  diagram,
                  testResults: testResults?.ok ? testResults : null,
                  elapsedSeconds,
                })
              }
              disabled={grading || sending}
              className="inline-flex items-center gap-1.5 h-7 px-3 rounded-md bg-[#ededed] hover:bg-white disabled:opacity-40 text-xs font-medium text-[#141415] transition-colors duration-150"
            >
              <Flag className="w-3 h-3" strokeWidth={1.5} />
              {grading ? "Grading..." : "Finish & grade"}
            </button>
          )}
        </div>
      </div>

      {isCompleted && (
        <div
          className={`rounded-xl border p-5 space-y-4 bg-[#19191b] ${
            session.scorecard.verdict === "PASS"
              ? "border-[#4cc38a]/35"
              : "border-[#e5a84b]/35"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {session.scorecard.verdict === "PASS" ? (
                <Award className="w-7 h-7 text-[#4cc38a]" strokeWidth={1.5} />
              ) : (
                <AlertTriangle className="w-7 h-7 text-[#e5a84b]" strokeWidth={1.5} />
              )}
              <div>
                <p className="text-xs font-mono text-[#85858b] tabular-nums">
                  Hiring committee verdict · Elapsed {formatTimer(elapsedSeconds)}
                </p>
                <h2 className="text-2xl font-medium tracking-tight text-[#ededed] tabular-nums">
                  {session.scorecard.verdict} — {session.scorecard.overallScore}/100
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {unlockedNextModule && (
                <div className="px-3 py-1.5 rounded-lg bg-[#4cc38a]/10 border border-[#4cc38a]/25 text-xs text-[#4cc38a] inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Unlocked: {unlockedNextModule.title}
                </div>
              )}
              <button
                onClick={() =>
                  downloadMarkdown(
                    `interview-scorecard-${session.company || "mock"}.md`,
                    formatScorecardMarkdown(session)
                  )
                }
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-[#ededed] transition-colors duration-150"
              >
                <Download className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                Export scorecard (.md)
              </button>
            </div>
          </div>

          <p className="text-sm text-[#a1a1a6] leading-relaxed">{session.scorecard.summary}</p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.entries(session.scorecard.dimensions || {}).map(([k, val]) => (
              <div
                key={k}
                className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-3"
              >
                <p className="text-[11px] text-[#85858b] capitalize">
                  {k.replace(/([A-Z])/g, " $1")}
                </p>
                <p className="text-lg font-medium text-[#ededed] tabular-nums mt-0.5">
                  {val}/100
                </p>
                <div className="w-full h-1 bg-white/[0.06] rounded-full mt-2 overflow-hidden">
                  <div
                    className="h-full bg-[#3b82f6] rounded-full"
                    style={{ width: `${val}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-3.5">
              <p className="font-medium text-[#4cc38a] mb-1.5">Strengths</p>
              <ul className="list-disc pl-4 space-y-1 text-[#a1a1a6]">
                {(session.scorecard.strengths || []).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-3.5">
              <p className="font-medium text-[#e5a84b] mb-1.5">Weak spots</p>
              <ul className="list-disc pl-4 space-y-1 text-[#a1a1a6]">
                {(session.scorecard.weakSpots || []).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-3.5">
              <p className="font-medium text-[#ededed] mb-1.5">Revision plan</p>
              <ul className="list-disc pl-4 space-y-1 text-[#a1a1a6]">
                {(session.scorecard.revisionPlan || []).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div
        className={`grid gap-5 ${
          session.mode === "behavioral" ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-2"
        }`}
      >
        {session.mode === "dsa" && (
          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl flex flex-col h-[60vh] min-h-[460px] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between bg-[#0f0f10]">
              <span className="text-xs font-medium text-[#a1a1a6] inline-flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                Code sandbox · Web Worker (2s timeout)
              </span>
              <button
                type="button"
                onClick={handleRunTests}
                disabled={runningTests || !code.trim()}
                className="inline-flex items-center gap-1.5 h-7 px-3 rounded-md bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] disabled:opacity-40 text-xs font-medium text-[#ededed] transition-colors duration-150"
              >
                <Play className="w-3 h-3 text-[#4cc38a]" strokeWidth={1.5} />
                {runningTests ? "Running..." : "Run tests"}
              </button>
            </div>

            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Tab") {
                  e.preventDefault();
                  const start = e.target.selectionStart;
                  const end = e.target.selectionEnd;
                  setCode(code.slice(0, start) + "  " + code.slice(end));
                  setTimeout(() => {
                    e.target.selectionStart = e.target.selectionEnd = start + 2;
                  }, 0);
                }
              }}
              disabled={isCompleted}
              placeholder="// Write your JavaScript solution here and click Run tests..."
              className="flex-1 w-full bg-[#0f0f10] p-4 text-sm font-mono text-[#ededed] placeholder-[#55555c] focus:outline-none resize-none leading-relaxed"
            />

            {testResults && (
              <div className="border-t border-white/[0.08] bg-[#19191b] p-3 max-h-44 overflow-y-auto space-y-2">
                {!testResults.ok ? (
                  <p className="text-xs text-[#e5484d] font-mono">{testResults.error}</p>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`font-medium tabular-nums ${
                          testResults.passed === testResults.total
                            ? "text-[#4cc38a]"
                            : "text-[#e5a84b]"
                        }`}
                      >
                        {testResults.passed}/{testResults.total} test cases passed
                      </span>
                      <span className="text-[11px] text-[#85858b] font-mono tabular-nums">
                        {testResults.totalRuntimeMs} ms
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {testResults.cases.map((tc) => (
                        <div
                          key={tc.index}
                          className={`text-[11px] rounded-md px-2.5 py-1.5 border flex items-center justify-between gap-2 ${
                            tc.passed
                              ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a]"
                              : "bg-[#e5484d]/10 border-[#e5484d]/25 text-[#e5484d]"
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            {tc.passed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                            )}
                            {tc.label} {tc.hidden ? "(Hidden)" : ""}
                          </span>
                          <span className="font-mono text-[10px] opacity-80 tabular-nums shrink-0">
                            {tc.runtimeMs}ms
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {session.mode === "system_design" && (
          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl flex flex-col h-[60vh] min-h-[460px] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between bg-[#0f0f10]">
              <span className="text-xs font-medium text-[#a1a1a6] inline-flex items-center gap-1.5 tabular-nums">
                <Layers className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                Architecture canvas ({diagram.nodes.length} nodes · {diagram.edges.length} links)
              </span>
              <button
                type="button"
                onClick={handleRunScaleSimulation}
                disabled={simulating}
                className="inline-flex items-center gap-1.5 h-7 px-3 rounded-md bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] disabled:opacity-40 text-xs font-medium text-[#ededed] transition-colors duration-150"
              >
                <Activity className="w-3.5 h-3.5 text-[#3b82f6]" strokeWidth={1.5} />
                {simulating ? "Simulating..." : "Simulate 50k RPS"}
              </button>
            </div>

            <div className="p-3 border-b border-white/[0.06] flex flex-wrap gap-1.5 bg-[#141415]">
              {ARCH_COMPONENTS.map((comp) => (
                <button
                  key={comp.type}
                  disabled={isCompleted}
                  onClick={() => handleAddNode(comp)}
                  className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-md bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150"
                >
                  <Plus className="w-3 h-3 text-[#85858b]" strokeWidth={1.5} />
                  {comp.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {diagram.nodes.length === 0 ? (
                <div className="text-center py-10 text-xs text-[#85858b]">
                  Add components above, click any two nodes to link them, then run{" "}
                  <span className="text-[#ededed] font-medium">Simulate 50k RPS</span> to detect bottlenecks.
                </div>
              ) : (
                <>
                  <p className="text-[11px] text-[#85858b]">
                    {connectFrom
                      ? "Click a target component to link, or click the same node to cancel."
                      : "Click any component to connect data flow."}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {diagram.nodes.map((node) => {
                      const alerts = scaleReport?.nodeAlerts?.[node.id] || [];
                      return (
                        <div
                          key={node.id}
                          onClick={() => !isCompleted && handleNodeClick(node.id)}
                          className={`p-3 rounded-lg border cursor-pointer space-y-1.5 transition-colors duration-150 ${
                            alerts.some((a) => a.severity === "critical")
                              ? "border-[#e5484d]/60 bg-[#e5484d]/10 text-[#ededed]"
                              : alerts.length > 0
                              ? "border-[#e5a84b]/60 bg-[#e5a84b]/10 text-[#ededed]"
                              : "border-white/[0.1] bg-[#0f0f10] text-[#ededed] hover:border-white/[0.2]"
                          } ${connectFrom === node.id ? "ring-1 ring-[#3b82f6] border-[#3b82f6]" : ""}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium truncate">{node.label}</span>
                            {!isCompleted && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveNode(node.id);
                                }}
                                className="text-[#85858b] hover:text-[#e5484d] transition-colors duration-150"
                                aria-label="Remove component"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                              </button>
                            )}
                          </div>
                          {alerts.map((a, i) => (
                            <p
                              key={i}
                              className="text-[10px] leading-snug text-[#a1a1a6] flex items-start gap-1"
                            >
                              <AlertTriangle
                                className="w-3 h-3 text-[#e5a84b] shrink-0 mt-0.5"
                                strokeWidth={1.5}
                              />
                              <span>{a.message}</span>
                            </p>
                          ))}
                        </div>
                      );
                    })}
                  </div>

                  {diagram.edges.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                      <p className="text-xs text-[#85858b] flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        Data flow connections
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {diagram.edges.map((edge, idx) => (
                          <span
                            key={idx}
                            className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#0f0f10] border border-white/[0.08] text-[#a1a1a6]"
                          >
                            {edge.fromLabel} → {edge.toLabel}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {scaleReport && (
                <div className="rounded-lg border border-white/[0.08] bg-[#0f0f10] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-medium tabular-nums ${
                        scaleReport.passed ? "text-[#4cc38a]" : "text-[#e5a84b]"
                      }`}
                    >
                      Scale health: {scaleReport.healthScore}/100
                    </span>
                    <span className="text-[11px] text-[#85858b] font-mono tabular-nums">
                      Max safe: {scaleReport.maxSafeRps.toLocaleString()} RPS · p99{" "}
                      {scaleReport.estimatedP99Ms}ms
                    </span>
                  </div>
                  <div className="space-y-1">
                    {scaleReport.findings.map((f, i) => (
                      <p
                        key={i}
                        className={`text-[11px] leading-relaxed ${
                          f.severity === "critical"
                            ? "text-[#e5484d]"
                            : f.severity === "warning"
                            ? "text-[#e5a84b]"
                            : f.severity === "ok"
                            ? "text-[#4cc38a]"
                            : "text-[#85858b]"
                        }`}
                      >
                        <strong className="font-medium">{f.title}:</strong> {f.detail}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl flex flex-col h-[60vh] min-h-[460px] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {(session.messages || []).map((m, idx) => (
              <div
                key={idx}
                className={`flex gap-2.5 ${m.role === "candidate" ? "justify-end" : "justify-start"}`}
              >
                {m.role === "interviewer" && (
                  <div className="w-7 h-7 rounded-md bg-[#232325] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === "candidate"
                      ? "bg-[#232325] border border-white/[0.1] text-[#ededed]"
                      : "bg-[#0f0f10] border border-white/[0.08] text-[#ededed]"
                  }`}
                >
                  <div className="prose prose-invert prose-sm max-w-none">
                    <ReactMarkdown>{m.content}</ReactMarkdown>
                  </div>
                  {m.followUpTopic && (
                    <p className="text-[11px] font-mono text-[#85858b] mt-2">
                      Next probe: {m.followUpTopic}
                    </p>
                  )}
                </div>
                {m.role === "candidate" && (
                  <div className="w-7 h-7 rounded-md bg-[#232325] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <p className="text-xs text-[#85858b] pl-9">
                Interviewer is evaluating your response...
              </p>
            )}
            <div ref={chatEndRef} />
          </div>

          {!isCompleted && (
            <form
              onSubmit={(e) => handleSubmit(e, false)}
              className="p-3 border-t border-white/[0.08] bg-[#0f0f10] flex gap-2"
            >
              <button
                type="button"
                onClick={() => handleSubmit(null, true)}
                disabled={sending}
                title="Request progressive hint"
                className="h-9 px-3 rounded-lg bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors duration-150"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#e5a84b]" strokeWidth={1.5} />
                Hint
              </button>

              {voice.sttSupported && (
                <button
                  type="button"
                  onClick={voice.toggleListening}
                  title={voice.listening ? "Stop voice input" : "Speak your answer"}
                  className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center shrink-0 transition-colors duration-150 ${
                    voice.listening
                      ? "bg-[#e5484d] border-[#e5484d] text-white"
                      : "bg-[#19191b] hover:bg-[#232325] border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed]"
                  }`}
                >
                  {voice.listening ? (
                    <MicOff className="w-4 h-4" strokeWidth={1.5} />
                  ) : (
                    <Mic className="w-4 h-4" strokeWidth={1.5} />
                  )}
                </button>
              )}

              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  voice.listening
                    ? "Listening... speak your approach aloud"
                    : "Explain your approach, complexity, or trade-offs..."
                }
                className="flex-1 h-9 bg-[#19191b] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-sm text-[#ededed] placeholder-[#55555c] focus:outline-none transition-colors duration-150"
              />
              <button
                type="submit"
                disabled={sending || !message.trim()}
                className="h-9 px-3.5 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-40 text-[#141415] inline-flex items-center justify-center transition-colors duration-150"
                aria-label="Send response"
              >
                <Send className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
