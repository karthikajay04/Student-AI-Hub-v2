import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Trophy,
  Bot,
  BookOpen,
  Code2,
  FileText,
  CalendarCheck,
  Activity,
  KeyRound,
  CornerDownLeft,
  Users,
} from "lucide-react";

const COMMANDS = [
  { id: "interview", title: "Interview Prep Studio", subtitle: "Mastery-gated DSA, System Design & Company mocks", path: "/tools/interview-prep", icon: Trophy, tag: "07" },
  { id: "collab", title: "TeamSpace", subtitle: "Hackathon ideas, channels, Kanban & Markdown docs", path: "/tools/collab", icon: Users, tag: "08" },
  { id: "agent", title: "AI Agent Workspace", subtitle: "Streaming SSE + ReAct tool-calling agent", path: "/tools/aichatbot", icon: Bot, tag: "01" },
  { id: "rag", title: "Knowledge Hub", subtitle: "PDF/YouTube summarizer, Hybrid RAG & flashcards", path: "/tools/knowledge-hub", icon: BookOpen, tag: "02" },
  { id: "code", title: "Code Studio", subtitle: "Code generator & debugger with failover", path: "/tools/code-studio", icon: Code2, tag: "03" },
  { id: "resume", title: "Resume Studio", subtitle: "ATS JD analyzer + live editable PDF/MD resume builder", path: "/tools/resumeanalyzer", icon: FileText, tag: "04" },
  { id: "planner", title: "Study Planner", subtitle: "Roadmaps, notes/to-do & focus timer", path: "/tools/study-planner", icon: CalendarCheck, tag: "05" },
  { id: "telemetry", title: "AI Gateway & Telemetry", subtitle: "TTFT, p95 latency, cache & circuit breakers", path: "/tools/telemetry", icon: Activity, tag: "06" },
  { id: "profile", title: "Profile & API Keys", subtitle: "Encrypted Gemini, Cerebras, OpenRouter & Ollama keys", path: "/profile", icon: KeyRound, tag: "Key" },
];

export default function CommandPalette() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
        setQuery("");
        setSelectedIndex(0);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMANDS;
    return COMMANDS.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.tag.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleSelect = (cmd) => {
    if (!cmd) return;
    setOpen(false);
    navigate(cmd.path);
  };

  const handleInputKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => (i + 1) % Math.max(1, filtered.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => (i - 1 + filtered.length) % Math.max(1, filtered.length));
    } else if (e.key === "Enter" && filtered[selectedIndex]) {
      e.preventDefault();
      handleSelect(filtered[selectedIndex]);
    }
  };

  if (!open) return null;

  return (
    <div
      className="paper-theme fixed inset-0 z-[100] bg-[#171717]/35 backdrop-blur-sm flex items-start justify-center pt-24 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl bg-[#f8f7f3] border border-[#d9d6d0] rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
          <Search className="w-4 h-4 text-[#85858b] shrink-0" strokeWidth={1.5} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Jump to any tool, Interview Studio, TeamSpace, or Profile..."
            className="flex-1 bg-transparent text-sm text-[#ededed] placeholder-[#55555c] focus:outline-none"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-[#0f0f10] border border-white/[0.08] text-[#85858b] font-mono">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {filtered.length === 0 ? (
            <p className="text-xs text-[#85858b] text-center py-8">No matching workspaces.</p>
          ) : (
            filtered.map((cmd, idx) => {
              const Icon = cmd.icon;
              const active = idx === selectedIndex;
              return (
                <button
                  key={cmd.id}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => handleSelect(cmd)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left transition-colors duration-150 ${
                    active
                      ? "bg-[#232325] text-[#ededed]"
                      : "text-[#a1a1a6] hover:bg-white/[0.03]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? "text-[#ededed]" : "text-[#85858b]"}`}
                      strokeWidth={1.5}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#ededed] truncate">{cmd.title}</p>
                      <p className="text-[11px] text-[#85858b] truncate">{cmd.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0f0f10] border border-white/[0.08] text-[#85858b]">
                      {cmd.tag}
                    </span>
                    {active && <CornerDownLeft className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-white/[0.06] bg-[#0f0f10] text-[11px] font-mono text-[#85858b] flex justify-between">
          <span>↑↓ navigate · ↵ open</span>
          <span>Ctrl K</span>
        </div>
      </div>
    </div>
  );
}
