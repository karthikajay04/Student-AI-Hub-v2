import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Bot,
  BookOpen,
  Code2,
  FileText,
  CalendarCheck,
  Activity,
  Trophy,
  Users,
  Search,
  ChevronDown,
  Columns2,
  X,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { SyntraMark } from "../../ui/syntra-hero";
import AccountSidebar from "../../AccountSidebar";

export const TOOL_NAV_ITEMS = [
  {
    id: "agent",
    label: "AI Agent",
    desc: "Streaming ReAct chat & tools",
    path: "/tools/aichatbot",
    icon: Bot,
  },
  {
    id: "collab",
    label: "TeamSpace",
    desc: "Live chat, Kanban & docs",
    path: "/tools/collab",
    icon: Users,
  },
  {
    id: "rag",
    label: "Knowledge Hub",
    desc: "Hybrid RAG, flashcards & quiz",
    path: "/tools/knowledge-hub",
    icon: BookOpen,
  },
  {
    id: "code",
    label: "Code Studio",
    desc: "Local repo AI agent & diffs",
    path: "/tools/code-studio",
    icon: Code2,
  },
  {
    id: "interview",
    label: "Interview Prep",
    desc: "Blind 75 & AI mock rounds",
    path: "/tools/interview-prep",
    icon: Trophy,
  },
  {
    id: "resume",
    label: "Resume Studio",
    desc: "ATS scoring & live editor",
    path: "/tools/resumeanalyzer",
    icon: FileText,
  },
  {
    id: "planner",
    label: "Study Planner",
    desc: "Roadmaps, tasks & timer",
    path: "/tools/study-planner",
    icon: CalendarCheck,
  },
  {
    id: "telemetry",
    label: "Telemetry",
    desc: "AI gateway & provider health",
    path: "/tools/telemetry",
    icon: Activity,
  },
];

export default function WorkbenchTopNav({
  activeToolId = null,
  customLabel = null,
  openedTools = [],
  splitToolId = null,
  onOpenSplit = null,
  onCloseSplit = null,
  showSplit = false,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [splitMenuOpen, setSplitMenuOpen] = useState(false);
  const switcherRef = useRef(null);
  const splitRef = useRef(null);

  const currentTool =
    TOOL_NAV_ITEMS.find((t) => t.id === activeToolId) ||
    TOOL_NAV_ITEMS.find(
      (t) =>
        location.pathname === t.path ||
        (t.path === "/tools/collab" && location.pathname.startsWith("/tools/collab"))
    ) ||
    null;

  const displayLabel = customLabel || currentTool?.label || "Workspace";

  useEffect(() => {
    setSwitcherOpen(false);
    setSplitMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onPointerDown = (e) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target)) {
        setSwitcherOpen(false);
      }
      if (splitRef.current && !splitRef.current.contains(e.target)) {
        setSplitMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setSwitcherOpen(false);
        setSplitMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const triggerCommandPalette = () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }));
  };

  const backPath = location.pathname.startsWith("/tools/collab/")
    ? "/tools/collab"
    : "/tools";
  const backLabel = location.pathname.startsWith("/tools/collab/")
    ? "TeamSpace"
    : "Back";

  return (
    <header
      className="shrink-0 sticky top-0 z-40 w-full bg-[#f8f7f3]/92 backdrop-blur-md border-b border-[#d9d6d0]"
      style={{ fontFamily: "'Onest', 'IBM Plex Sans', sans-serif" }}
    >
      <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
        {/* Left: Back Button + Brand + Breadcrumb Tool Switcher */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => navigate(backPath)}
            title={`Back to ${backPath === "/tools" ? "all tools" : "TeamSpace"}`}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/90 hover:bg-white border border-[#d9d6d0] hover:border-[#ff7a2f] text-[12px] font-medium text-[#171717] hover:text-[#ff7a2f] transition-colors duration-150 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>{backLabel}</span>
          </button>

          <Link
            to="/"
            aria-label="Student AI Hub home"
            className="flex items-center gap-2 text-[#171717] hover:opacity-80 transition-opacity shrink-0"
          >
            <SyntraMark className="w-7 h-7" />
            <span className="hidden md:inline text-[17px] font-medium tracking-[-0.04em]">
              student ai hub
            </span>
          </Link>

          <span className="text-[#c5c0b7] text-sm select-none">/</span>

          <Link
            to="/tools"
            className="text-[13px] font-medium text-[#74716c] hover:text-[#171717] transition-colors shrink-0"
          >
            Tools
          </Link>

          <span className="text-[#c5c0b7] text-sm select-none">/</span>

          <div ref={switcherRef} className="relative min-w-0">
            <button
              type="button"
              onClick={() => setSwitcherOpen((v) => !v)}
              aria-expanded={switcherOpen}
              aria-haspopup="menu"
              className={`inline-flex items-center gap-2 h-8 pl-2.5 pr-3 rounded-full border text-[13px] font-semibold transition-all duration-150 max-w-[200px] sm:max-w-[260px] ${
                switcherOpen
                  ? "bg-white border-[#ff7a2f] text-[#171717] shadow-sm"
                  : "bg-white/90 hover:bg-white border-[#d9d6d0] hover:border-[#ff7a2f]/60 text-[#171717]"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-[#ff7a2f] shrink-0" />
              <span className="truncate">{displayLabel}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#74716c] shrink-0 transition-transform duration-150 ${
                  switcherOpen ? "rotate-180 text-[#ff7a2f]" : ""
                }`}
                strokeWidth={1.8}
              />
            </button>

            {switcherOpen && (
              <div
                role="menu"
                className="absolute left-0 mt-2 w-[310px] sm:w-[400px] rounded-2xl bg-white border border-[#d9d6d0] shadow-[0_20px_50px_-15px_rgba(40,32,24,0.22)] p-2 z-50"
              >
                <div className="px-3 py-2 flex items-center justify-between border-b border-[#efede8]">
                  <span className="text-[12px] font-semibold text-[#171717]">
                    Switch workspace tool
                  </span>
                  <span className="text-[11px] font-mono text-[#74716c]">
                    {showSplit ? "Shift+Click to split" : "8 modules"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-1.5">
                  {TOOL_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isPrimary = currentTool?.id === item.id;
                    const isSplit = splitToolId === item.id;
                    const isBgAlive =
                      openedTools.includes(item.id) && !isPrimary && !isSplit;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={(e) => {
                          setSwitcherOpen(false);
                          if (e.shiftKey && showSplit && onOpenSplit && item.id !== currentTool?.id) {
                            onOpenSplit(item.id);
                          } else {
                            navigate(item.path);
                          }
                        }}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl text-left transition-colors duration-150 ${
                          isPrimary
                            ? "bg-[#fff7ed] border border-[#fed7aa]"
                            : isSplit
                            ? "bg-[#f0fdf4] border border-[#bbf7d0]"
                            : "border border-transparent hover:bg-[#f8f7f3]"
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            isPrimary
                              ? "bg-[#ff7a2f] text-white"
                              : isSplit
                              ? "bg-[#16a34a] text-white"
                              : "bg-[#f1efe9] text-[#57534e]"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" strokeWidth={1.7} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[12px] font-semibold truncate ${
                                isPrimary
                                  ? "text-[#ea580c]"
                                  : isSplit
                                  ? "text-[#15803d]"
                                  : "text-[#171717]"
                              }`}
                            >
                              {item.label}
                            </span>
                            {isBgAlive && (
                              <span
                                title="Running in background"
                                className="w-1.5 h-1.5 rounded-full bg-[#16a34a] shrink-0"
                              />
                            )}
                          </div>
                          <p className="text-[11px] text-[#74716c] truncate mt-0.5">
                            {item.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="px-3 py-2 border-t border-[#efede8] flex items-center justify-between gap-2">
                  <Link
                    to="/tools"
                    onClick={() => setSwitcherOpen(false)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#ff7a2f] hover:text-[#ea681e]"
                  >
                    All tools directory
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.8} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      triggerCommandPalette();
                    }}
                    className="text-[11px] font-mono text-[#74716c] hover:text-[#171717]"
                  >
                    Ctrl+K search
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick Search, Split View, Account Drawer */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={triggerCommandPalette}
            title="Command palette (Ctrl+K)"
            className="hidden sm:inline-flex items-center gap-2 h-8 px-3 rounded-full bg-white/85 hover:bg-white border border-[#d9d6d0] text-[12px] text-[#74716c] hover:text-[#171717] transition-colors duration-150"
          >
            <Search className="w-3.5 h-3.5" strokeWidth={1.7} />
            <span className="hidden lg:inline">Quick jump</span>
            <kbd className="px-1.5 py-0.2 rounded bg-[#f8f7f3] border border-[#d9d6d0] font-mono text-[10px] text-[#74716c]">
              ⌘K
            </kbd>
          </button>

          {showSplit && onOpenSplit && (
            <div ref={splitRef} className="relative">
              <button
                type="button"
                onClick={() => setSplitMenuOpen((v) => !v)}
                title="Open a second tool side-by-side"
                className={`h-8 px-3 rounded-full border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors duration-150 ${
                  splitToolId
                    ? "bg-[#fff7ed] border-[#ff7a2f]/60 text-[#ea580c]"
                    : "bg-white/85 hover:bg-white border-[#d9d6d0] text-[#57534e] hover:text-[#171717]"
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" strokeWidth={1.7} />
                <span className="hidden sm:inline">{splitToolId ? "Split on" : "Split"}</span>
              </button>

              {splitMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#d9d6d0] shadow-[0_20px_50px_-15px_rgba(40,32,24,0.22)] py-1.5 z-50">
                  <p className="px-3.5 py-1.5 text-[11px] font-mono text-[#74716c] border-b border-[#efede8]">
                    Open side-by-side
                  </p>
                  <div className="py-1">
                    {TOOL_NAV_ITEMS.filter((it) => it.id !== currentTool?.id).map((it) => {
                      const Icon = it.icon;
                      const active = splitToolId === it.id;
                      return (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => {
                            if (active) onCloseSplit?.();
                            else onOpenSplit(it.id);
                            setSplitMenuOpen(false);
                          }}
                          className={`w-full px-3.5 py-2 text-left text-[12px] flex items-center justify-between gap-2 transition-colors ${
                            active
                              ? "bg-[#fff7ed] text-[#ea580c] font-medium"
                              : "text-[#171717] hover:bg-[#f8f7f3]"
                          }`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <Icon className="w-3.5 h-3.5" strokeWidth={1.6} />
                            {it.label}
                          </span>
                          {active && <span className="text-[10px] font-mono">open</span>}
                        </button>
                      );
                    })}
                  </div>
                  {splitToolId && (
                    <button
                      type="button"
                      onClick={() => {
                        onCloseSplit?.();
                        setSplitMenuOpen(false);
                      }}
                      className="w-full mt-1 pt-2 pb-1.5 border-t border-[#efede8] px-3.5 text-left text-[12px] font-medium text-[#dc2626] hover:bg-[#fef2f2] inline-flex items-center gap-1.5"
                    >
                      <X className="w-3.5 h-3.5" strokeWidth={1.8} />
                      Close split view
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <AccountSidebar inline />
        </div>
      </div>
    </header>
  );
}
