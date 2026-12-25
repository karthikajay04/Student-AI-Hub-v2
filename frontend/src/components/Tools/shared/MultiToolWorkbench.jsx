import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Bot,
  BookOpen,
  Code2,
  FileText,
  CalendarCheck,
  Activity,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { WorkbenchContext } from "./WorkbenchContext";
import WorkbenchTopNav from "./WorkbenchTopNav";

const AIChatbot = lazy(() => import("../AIChatbot"));
const KnowledgeHub = lazy(() => import("../KnowledgeHub"));
const CodeStudio = lazy(() => import("../CodeStudio"));
const ResumeAnalyzer = lazy(() => import("../ResumeAnalyzer"));
const StudyPlanner = lazy(() => import("../StudyPlanner"));
const TelemetryDashboard = lazy(() => import("../TelemetryDashboard"));
const InterviewPrepStudio = lazy(() => import("../InterviewPrep/InterviewPrepStudio"));
const CollabHub = lazy(() => import("../Collab/CollabHub"));

export const WORKBENCH_TOOLS = [
  { id: "agent", label: "AI Agent", path: "/tools/aichatbot", icon: Bot, Component: AIChatbot },
  { id: "rag", label: "Knowledge Hub", path: "/tools/knowledge-hub", icon: BookOpen, Component: KnowledgeHub },
  { id: "code", label: "Code Studio", path: "/tools/code-studio", icon: Code2, Component: CodeStudio },
  { id: "resume", label: "Resume Studio", path: "/tools/resumeanalyzer", icon: FileText, Component: ResumeAnalyzer },
  { id: "planner", label: "Study Planner", path: "/tools/study-planner", icon: CalendarCheck, Component: StudyPlanner },
  { id: "telemetry", label: "Telemetry", path: "/tools/telemetry", icon: Activity, Component: TelemetryDashboard },
  { id: "interview", label: "Interview Prep", path: "/tools/interview-prep", icon: Trophy, Component: InterviewPrepStudio },
  { id: "collab", label: "TeamSpace", path: "/tools/collab", icon: Users, Component: CollabHub },
];

function ToolFallback() {
  return (
    <div className="flex-1 flex items-center justify-center bg-[#f8f7f3] text-xs font-mono text-[#74716c]">
      Loading tool...
    </div>
  );
}

export default function MultiToolWorkbench() {
  const location = useLocation();

  const activeTool = useMemo(() => {
    return (
      WORKBENCH_TOOLS.find((t) => location.pathname === t.path) ||
      WORKBENCH_TOOLS[0]
    );
  }, [location.pathname]);

  // Keep-alive set of visited tools so switching never unmounts running streams/timers/state
  const [openedTools, setOpenedTools] = useState(() => [activeTool.id]);
  const [splitToolId, setSplitToolId] = useState(null);

  useEffect(() => {
    setOpenedTools((prev) => (prev.includes(activeTool.id) ? prev : [...prev, activeTool.id]));
    if (splitToolId === activeTool.id) {
      setSplitToolId(null);
    }
  }, [activeTool.id, splitToolId]);

  const openSplitTool = (toolId) => {
    if (!toolId || toolId === activeTool.id) return;
    setOpenedTools((prev) => (prev.includes(toolId) ? prev : [...prev, toolId]));
    setSplitToolId(toolId);
  };

  const closeSplit = () => setSplitToolId(null);

  const ctxValue = useMemo(
    () => ({
      insideMultiHost: true,
      activeToolId: activeTool.id,
      splitToolId,
      openedTools,
      openSplitTool,
      closeSplit,
    }),
    [activeTool.id, splitToolId, openedTools]
  );

  return (
    <WorkbenchContext.Provider value={ctxValue}>
      <div
        className="h-screen w-screen overflow-hidden bg-[#f8f7f3] text-[#171717] flex flex-col"
        style={{ fontFamily: "'Onest', 'IBM Plex Sans', sans-serif" }}
      >
        {/* Unified Top Navbar — zero disconnected left sidebar */}
        <WorkbenchTopNav
          activeToolId={activeTool.id}
          openedTools={openedTools}
          splitToolId={splitToolId}
          onOpenSplit={openSplitTool}
          onCloseSplit={closeSplit}
          showSplit
        />

        {/* Keep-Alive Tool Panes (1 full-width pane OR 2 side-by-side panes in Split View) */}
        <div className="flex-1 min-h-0 w-full flex overflow-hidden">
          {WORKBENCH_TOOLS.filter((t) => openedTools.includes(t.id)).map((tool) => {
            const isPrimary = tool.id === activeTool.id;
            const isSplit = tool.id === splitToolId;
            const visible = isPrimary || isSplit;
            const ToolComp = tool.Component;

            return (
              <div
                key={tool.id}
                className={
                  visible
                    ? `relative flex-1 min-w-0 h-full flex flex-col overflow-hidden ${
                        isSplit ? "border-l border-[#d9d6d0]" : ""
                      }`
                    : "hidden"
                }
              >
                {isSplit && (
                  <button
                    type="button"
                    onClick={closeSplit}
                    title="Close split pane"
                    className="absolute top-2 right-3 z-20 h-7 w-7 rounded-full bg-white hover:bg-[#fff7ed] border border-[#d9d6d0] text-[#74716c] hover:text-[#ff7a2f] flex items-center justify-center transition-colors duration-150 shadow-xs"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </button>
                )}
                <Suspense fallback={<ToolFallback />}>
                  <ToolComp />
                </Suspense>
              </div>
            );
          })}
        </div>
      </div>
    </WorkbenchContext.Provider>
  );
}
