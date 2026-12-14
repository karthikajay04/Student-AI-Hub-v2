import React, { useState } from "react";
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
  Search,
  History,
  LayoutGrid,
  Columns2,
} from "lucide-react";
import { useAuth } from "../../../store/auth";
import AccountSidebar from "../../AccountSidebar";
import { useWorkbench } from "./WorkbenchContext";

const RAIL_ITEMS = [
  { id: "agent", label: "Agent", path: "/tools/aichatbot", icon: Bot },
  { id: "rag", label: "Knowledge Hub", path: "/tools/knowledge-hub", icon: BookOpen },
  { id: "code", label: "Code Studio", path: "/tools/code-studio", icon: Code2 },
  { id: "resume", label: "Resume Studio", path: "/tools/resumeanalyzer", icon: FileText },
  { id: "planner", label: "Study Planner", path: "/tools/study-planner", icon: CalendarCheck },
  { id: "telemetry", label: "Telemetry", path: "/tools/telemetry", icon: Activity },
  { id: "interview", label: "Interview Prep", path: "/tools/interview-prep", icon: Trophy },
  { id: "collab", label: "TeamSpace", path: "/tools/collab", icon: Users },
];

export default function ToolLayout({
  title,
  subtitle,
  badge,
  tabs = [],
  activeTab,
  onTabChange,
  rightActions = null,
  onOpenHistory = null,
  historyCount = 0,
  fullBleed = false,
  theme = "paper",
  children,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuth((s) => s.user);
  const wb = useWorkbench();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [splitMenuOpen, setSplitMenuOpen] = useState(false);

  const isPaper = theme === "paper";

  const initials = (user?.name || "S")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const triggerCommandPalette = () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }));
  };

  const mainColumn = (
    <div
      className={`flex-1 min-w-0 h-full flex flex-col overflow-hidden ${
        isPaper
          ? "paper-theme bg-[#f8f7f3] text-[#171717]"
          : "bg-[#0c0c0d] text-[#ededed]"
      }`}
      style={
        isPaper
          ? { fontFamily: "'Onest', 'IBM Plex Sans', sans-serif" }
          : undefined
      }
    >
      <header
        className={`h-12 shrink-0 px-4 border-b flex items-center justify-between gap-4 ${
          isPaper
            ? "bg-[#f8f7f3]/90 border-[#d9d6d0] backdrop-blur-md"
            : "bg-[#0c0c0d] border-white/[0.07]"
        }`}
      >
        <div className="flex items-center gap-5 min-w-0 h-full">
          <div className="flex items-center gap-2.5 shrink-0">
            {isPaper && (
              <span className="size-2 rounded-full bg-[#ff7a2f] shadow-[0_0_0_3px_rgba(255,122,47,0.16)]" />
            )}
            <h1
              className={`text-[13px] font-medium tracking-tight truncate ${
                isPaper ? "text-[#171717] font-semibold" : "text-[#ededed]"
              }`}
            >
              {title}
            </h1>
            {badge && !tabs.length && (
              <span
                className={`hidden md:inline font-mono text-[11px] ${
                  isPaper ? "text-[#74716c]" : "text-[#6e6e73]"
                }`}
              >
                {badge}
              </span>
            )}
          </div>

          {tabs.length > 0 && (
            <nav className="flex items-center gap-1 h-full overflow-x-auto">
              {tabs.map((t) => {
                const isActive = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onTabChange?.(t.id)}
                    className={`relative h-full px-2.5 text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors duration-150 ${
                      isPaper
                        ? isActive
                          ? "text-[#171717]"
                          : "text-[#74716c] hover:text-[#171717]"
                        : isActive
                        ? "text-[#ededed]"
                        : "text-[#85858b] hover:text-[#ededed]"
                    }`}
                  >
                    <span>{t.label}</span>
                    {t.count != null && t.count > 0 && (
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.2 rounded tabular-nums ${
                          isPaper
                            ? "bg-black/[0.06] text-[#74716c]"
                            : "bg-white/[0.07] text-[#a1a1a6]"
                        }`}
                      >
                        {t.count}
                      </span>
                    )}
                    {isActive && (
                      <span
                        className={`absolute left-2 right-2 bottom-0 h-[2px] rounded-t ${
                          isPaper ? "bg-[#ff7a2f]" : "bg-[#3b82f6]"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {rightActions}

          {wb.insideMultiHost && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setSplitMenuOpen((v) => !v)}
                title="Open a second tool side-by-side"
                className={`h-7 px-2.5 rounded-full border text-[12px] inline-flex items-center gap-1.5 transition-colors duration-150 ${
                  isPaper
                    ? wb.splitToolId
                      ? "bg-[#fff7ed] border-[#ff7a2f]/50 text-[#ff7a2f]"
                      : "bg-white/80 hover:bg-white border-[#d9d6d0] text-[#74716c] hover:text-[#171717]"
                    : wb.splitToolId
                    ? "bg-[#1a1a1d] border-[#4cc38a]/40 text-[#4cc38a]"
                    : "bg-transparent hover:bg-white/[0.06] border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed]"
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span className="hidden xl:inline">Split</span>
              </button>

              {splitMenuOpen && (
                <div
                  className={`absolute right-0 mt-1.5 w-48 rounded-xl py-1 z-50 shadow-xl border ${
                    isPaper
                      ? "bg-white border-[#d9d6d0]"
                      : "bg-[#121214] border-white/[0.1]"
                  }`}
                  onMouseLeave={() => setSplitMenuOpen(false)}
                >
                  <p
                    className={`px-3 py-1 text-[10px] font-mono ${
                      isPaper ? "text-[#74716c]" : "text-[#6e6e73]"
                    }`}
                  >
                    Open side-by-side
                  </p>
                  {RAIL_ITEMS.filter((it) => it.id !== wb.activeToolId).map((it) => {
                    const Icon = it.icon;
                    const active = wb.splitToolId === it.id;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => {
                          if (active) wb.closeSplit();
                          else wb.openSplitTool(it.id);
                          setSplitMenuOpen(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                          isPaper
                            ? active
                              ? "bg-[#fff7ed] text-[#ff7a2f]"
                              : "text-[#171717] hover:bg-[#f8f7f3]"
                            : active
                            ? "bg-white/[0.07] text-[#4cc38a]"
                            : "text-[#a1a1a6] hover:bg-white/[0.04] hover:text-[#ededed]"
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Icon className="w-3.5 h-3.5" strokeWidth={1.5} />
                          {it.label}
                        </span>
                        {active && <span className="text-[10px] font-mono">open</span>}
                      </button>
                    );
                  })}
                  {wb.splitToolId && (
                    <button
                      type="button"
                      onClick={() => {
                        wb.closeSplit();
                        setSplitMenuOpen(false);
                      }}
                      className={`w-full mt-1 pt-1.5 border-t px-3 py-1.5 text-left text-xs ${
                        isPaper
                          ? "border-[#d9d6d0] text-[#dc2626] hover:bg-[#fef2f2]"
                          : "border-white/[0.07] text-[#e5484d] hover:bg-white/[0.04]"
                      }`}
                    >
                      Close split view
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              title="Session history"
              className={`h-7 px-2.5 rounded-full border text-[12px] inline-flex items-center gap-1.5 transition-colors duration-150 ${
                isPaper
                  ? "bg-white/80 hover:bg-white border-[#d9d6d0] text-[#74716c] hover:text-[#171717]"
                  : "bg-transparent hover:bg-white/[0.06] border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed]"
              }`}
            >
              <History className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">History</span>
              {historyCount > 0 && (
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    isPaper ? "text-[#ff7a2f]" : "text-[#85858b]"
                  }`}
                >
                  {historyCount}
                </span>
              )}
            </button>
          )}
        </div>
      </header>

      {fullBleed ? (
        <main
          className={`flex-1 min-h-0 overflow-hidden flex flex-col ${
            isPaper ? "bg-[#f8f7f3]" : "bg-[#0c0c0d]"
          }`}
        >
          {children}
        </main>
      ) : (
        <main
          className={`flex-1 min-h-0 overflow-y-auto ${
            isPaper ? "bg-[#f8f7f3]" : "bg-[#0c0c0d]"
          }`}
          style={
            isPaper
              ? {
                  background:
                    "radial-gradient(ellipse 60% 45% at 85% 0%, rgba(255,122,47,0.06) 0%, transparent 70%), radial-gradient(ellipse 50% 40% at 15% 0%, rgba(255,255,255,0.85) 0%, transparent 70%), #f8f7f3",
                }
              : undefined
          }
        >
          <div className="max-w-[1360px] mx-auto px-6 py-6 space-y-6">
            {subtitle && (
              <p
                className={`text-[12px] max-w-2xl -mt-1 ${
                  isPaper ? "text-[#74716c]" : "text-[#85858b]"
                }`}
              >
                {subtitle}
              </p>
            )}
            {children}
          </div>
        </main>
      )}
    </div>
  );

  // Inside MultiToolWorkbench, the shared 56px left icon rail is already rendered once by the host
  if (wb.insideMultiHost) {
    return mainColumn;
  }

  // Standalone route (/profile, /tools/collab/:projectId) renders its own 56px left icon rail
  return (
    <div
      className={`h-screen w-screen overflow-hidden flex ${
        isPaper ? "bg-[#f8f7f3] text-[#171717]" : "bg-[#0c0c0d] text-[#ededed]"
      }`}
    >
      <aside
        className={`w-14 shrink-0 h-full border-r flex flex-col items-center justify-between py-2.5 z-30 ${
          isPaper
            ? "bg-[#f8f7f3] border-[#d9d6d0]"
            : "bg-[#0c0c0d] border-white/[0.07]"
        }`}
      >
        <div className="flex flex-col items-center gap-1 w-full">
          <button
            type="button"
            onClick={() => navigate("/")}
            title="Home"
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors duration-150 ${
              isPaper
                ? "text-[#74716c] hover:text-[#171717] hover:bg-black/5"
                : "text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.05]"
            }`}
          >
            <Home className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={() => navigate("/tools")}
            title="All tools directory"
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors duration-150 ${
              isPaper
                ? location.pathname === "/tools"
                  ? "bg-white text-[#171717] border border-[#d9d6d0]"
                  : "text-[#74716c] hover:text-[#171717] hover:bg-black/5"
                : location.pathname === "/tools"
                ? "bg-white/[0.07] text-[#ededed]"
                : "text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.05]"
            }`}
          >
            <LayoutGrid className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <div
            className={`w-6 h-px my-1.5 ${
              isPaper ? "bg-[#d9d6d0]" : "bg-white/[0.07]"
            }`}
          />

          {RAIL_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              location.pathname === item.path ||
              (item.path === "/tools/collab" && location.pathname.startsWith("/tools/collab"));
            return (
              <div key={item.id} className="relative w-full flex justify-center">
                {active && (
                  <span
                    className={`absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-r ${
                      isPaper ? "bg-[#ff7a2f]" : "bg-[#3b82f6]"
                    }`}
                  />
                )}
                <button
                  type="button"
                  onClick={() => navigate(item.path)}
                  title={item.label}
                  className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors duration-150 ${
                    isPaper
                      ? active
                        ? "bg-white text-[#ff7a2f] border border-[#d9d6d0] shadow-xs"
                        : "text-[#74716c] hover:text-[#171717] hover:bg-black/5"
                      : active
                      ? "bg-white/[0.07] text-[#ededed]"
                      : "text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.05]"
                  }`}
                >
                  <Icon className="w-4 h-4" strokeWidth={1.5} />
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
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors duration-150 ${
              isPaper
                ? "text-[#74716c] hover:text-[#171717] hover:bg-black/5"
                : "text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.05]"
            }`}
          >
            <Search className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            title="Account & API keys"
            className={`w-8 h-8 rounded-full border text-[11px] font-medium flex items-center justify-center transition-colors duration-150 ${
              isPaper
                ? "bg-[#171717] border-[#171717] text-white hover:bg-[#ff7a2f] hover:border-[#ff7a2f]"
                : location.pathname === "/profile"
                ? "bg-[#232325] border-[#3b82f6]/60 text-[#ededed]"
                : "bg-[#141416] border-white/[0.1] text-[#a1a1a6] hover:text-[#ededed] hover:border-white/[0.2]"
            }`}
          >
            {initials}
          </button>
        </div>
      </aside>

      {mainColumn}

      <AccountSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
    </div>
  );
}
