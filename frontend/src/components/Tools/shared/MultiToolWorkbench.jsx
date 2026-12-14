import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Bot,
  BookOpen,
  Code2,
  FileText,
  CalendarCheck,
  Activity,
  Trophy,
  Users,
  Home,
  LayoutGrid,
  Search,
  X,
} from "lucide-react";
import { useAuth } from "../../../store/auth";
import AccountSidebar from "../../AccountSidebar";
import { WorkbenchContext } from "./WorkbenchContext";

const AIChatbot = lazy(() => import("../AIChatbot"));
const KnowledgeHub = lazy(() => import("../KnowledgeHub"));
const CodeStudio = lazy(() => import("../CodeStudio"));
const ResumeAnalyzer = lazy(() => import("../ResumeAnalyzer"));
const StudyPlanner = lazy(() => import("../StudyPlanner"));
const TelemetryDashboard = lazy(() => import("../TelemetryDashboard"));
const InterviewPrepStudio = lazy(() => import("../InterviewPrep/InterviewPrepStudio"));
const CollabHub = lazy(() => import("../Collab/CollabHub"));

export const WORKBENCH_TOOLS = [
  { id: "agent", label: "Agent", path: "/tools/aichatbot", icon: Bot, Component: AIChatbot },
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
    <div className="flex-1 flex items-center justify-center bg-[#0c0c0d] text-xs font-mono text-[#6e6e73]">
      Loading tool...
    </div>
  );
}

export default function MultiToolWorkbench() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuth((s) => s.user);
  const [sidebarOpen, setSidebarOpen] = useState(false);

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

  const initials = (user?.name || "S")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const triggerCommandPalette = () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }));
  };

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
      <div className="h-screen w-screen overflow-hidden bg-[#0c0c0d] text-[#ededed] flex">
        {/* Shared 56px Obsidian Left Icon Rail */}
        <aside className="w-14 shrink-0 h-full bg-[#0c0c0d] border-r border-white/[0.07] flex flex-col items-center justify-between py-2.5 z-30">
          <div className="flex flex-col items-center gap-1 w-full">
            <button
              type="button"
              onClick={() => navigate("/")}
              title="Home"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.05] transition-colors duration-150"
            >
              <Home className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <button
              type="button"
              onClick={() => navigate("/tools")}
              title="All tools directory"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.05] transition-colors duration-150"
            >
              <LayoutGrid className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <div className="w-6 h-px bg-white/[0.07] my-1.5" />

            {WORKBENCH_TOOLS.map((item) => {
              const Icon = item.icon;
              const isPrimary = activeTool.id === item.id;
              const isSplit = splitToolId === item.id;
              const isOpenInBg = openedTools.includes(item.id) && !isPrimary && !isSplit;

              return (
                <div key={item.id} className="relative w-full flex justify-center">
                  {(isPrimary || isSplit) && (
                    <span
                      className={`absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-r ${
                        isPrimary ? "bg-[#3b82f6]" : "bg-[#4cc38a]"
                      }`}
                    />
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      if (e.shiftKey && item.id !== activeTool.id) {
                        openSplitTool(item.id);
                      } else {
                        navigate(item.path);
                      }
                    }}
                    title={`${item.label} (Shift+Click to open side-by-side)`}
                    className={`relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors duration-150 ${
                      isPrimary || isSplit
                        ? "bg-white/[0.07] text-[#ededed]"
                        : "text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.05]"
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.5} />
                    {isOpenInBg && (
                      <span
                        title="Active in background"
                        className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-[#4cc38a]/80"
                      />
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={triggerCommandPalette}
              title="Command palette (Ctrl+K)"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.05] transition-colors duration-150"
            >
              <Search className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              title="Account & API keys"
              className="w-8 h-8 rounded-lg border bg-[#141416] border-white/[0.1] text-[11px] font-medium text-[#a1a1a6] hover:text-[#ededed] hover:border-white/[0.2] flex items-center justify-center transition-colors duration-150"
            >
              {initials}
            </button>
          </div>
        </aside>

        {/* Keep-Alive Tool Panes (1 full-width pane OR 2 side-by-side panes in Split View) */}
        <div className="flex-1 min-w-0 h-full flex overflow-hidden">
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
                        isSplit ? "border-l border-white/[0.07]" : ""
                      }`
                    : "hidden"
                }
              >
                {isSplit && (
                  <button
                    type="button"
                    onClick={closeSplit}
                    title="Close split pane"
                    className="absolute top-2.5 right-3 z-20 h-7 w-7 rounded-md bg-[#121214] hover:bg-white/[0.08] border border-white/[0.08] text-[#85858b] hover:text-[#ededed] flex items-center justify-center transition-colors duration-150"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                )}
                <Suspense fallback={<ToolFallback />}>
                  <ToolComp />
                </Suspense>
              </div>
            );
          })}
        </div>

        <AccountSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      </div>
    </WorkbenchContext.Provider>
  );
}
