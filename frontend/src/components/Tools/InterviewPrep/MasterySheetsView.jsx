import React, { useState } from "react";
import {
  Lock,
  Unlock,
  CheckCircle2,
  Play,
  ChevronDown,
  ChevronUp,
  Layers,
  Code2,
  ExternalLink,
  Trophy,
  Award,
  ArrowRight,
  Search,
} from "lucide-react";
import StreakAndBadgesBar from "./StreakAndBadgesBar";

export default function MasterySheetsView({
  dsaModules = [],
  sdModules = [],
  blind75Joined = false,
  streak = null,
  onJoinBlind75,
  joining = false,
  onOpenProblemSolver,
  onToggleProblem,
  onStartGatekeeper,
  startingModuleId,
}) {
  const [track, setTrack] = useState("dsa");
  const [expandedId, setExpandedId] = useState(dsaModules[0]?.id || "");
  const [searchQuery, setSearchQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("All"); // 'All' | 'Easy' | 'Medium' | 'Hard' | 'Unsolved'

  const list = track === "dsa" ? dsaModules : sdModules;

  return (
    <div className="space-y-5">
      {track === "dsa" && !blind75Joined ? (
        <div className="rounded-xl border border-white/[0.12] bg-[#19191b] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-xs font-mono text-[#a1a1a6] inline-flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-[#3b82f6]" strokeWidth={1.5} />
              Blind 75 verified contest
            </span>
            <h3 className="text-lg font-medium text-[#ededed]">
              Join the Blind 75 verified coding challenge
            </h3>
            <p className="text-xs text-[#85858b] max-w-2xl leading-relaxed">
              Submit working code (JS, Python, Java, or C++) verified by the AI judge, build a daily streak on the 12-week heatmap, and unlock checkpoint badges by passing each gatekeeper interview.
            </p>
          </div>
          <button
            onClick={onJoinBlind75}
            disabled={joining}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] font-medium text-xs transition-colors duration-150 shrink-0"
          >
            {joining ? "Joining..." : "Join Blind 75"}
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      ) : (
        <StreakAndBadgesBar streak={streak} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex bg-[#0f0f10] border border-white/[0.08] rounded-lg p-0.5">
          <button
            onClick={() => {
              setTrack("dsa");
              setExpandedId(dsaModules[0]?.id || "");
            }}
            className={`h-8 px-3.5 rounded-md text-xs font-medium inline-flex items-center gap-2 tabular-nums transition-colors duration-150 ${
              track === "dsa"
                ? "bg-[#232325] text-[#ededed]"
                : "text-[#85858b] hover:text-[#ededed]"
            }`}
          >
            <Code2 className="w-3.5 h-3.5" strokeWidth={1.5} />
            Blind 75 DSA ({dsaModules.filter((m) => m.status === "passed").length}/
            {dsaModules.length})
          </button>
          <button
            onClick={() => {
              setTrack("system_design");
              setExpandedId(sdModules[0]?.id || "");
            }}
            className={`h-8 px-3.5 rounded-md text-xs font-medium inline-flex items-center gap-2 tabular-nums transition-colors duration-150 ${
              track === "system_design"
                ? "bg-[#232325] text-[#ededed]"
                : "text-[#85858b] hover:text-[#ededed]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" strokeWidth={1.5} />
            System Design ({sdModules.filter((m) => m.status === "passed").length}/
            {sdModules.length})
          </button>
        </div>

        <p className="text-xs text-[#85858b]">
          Pass each <span className="text-[#ededed] font-medium">Gatekeeper interview (70+)</span> to unlock the next checkpoint.
        </p>
      </div>

      {track === "dsa" && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search
              className="w-3.5 h-3.5 text-[#85858b] absolute left-3 top-1/2 -translate-y-1/2"
              strokeWidth={1.5}
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Blind 75 problem or pattern..."
              className="w-full h-8 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg pl-8 pr-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
            />
          </div>

          <div className="flex bg-[#0f0f10] border border-white/[0.08] rounded-lg p-0.5">
            {["All", "Easy", "Medium", "Hard", "Unsolved"].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setDifficultyFilter(lvl)}
                className={`h-6 px-2.5 rounded text-[11px] font-medium transition-colors duration-150 ${
                  difficultyFilter === lvl
                    ? "bg-[#232325] text-[#ededed]"
                    : "text-[#85858b] hover:text-[#ededed]"
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        {list.map((mod) => {
          const isLocked = mod.status === "locked";
          const isPassed = mod.status === "passed";
          const isOpen = expandedId === mod.id;
          const solvedCount = mod.solvedProblems?.length || 0;

          return (
            <div
              key={mod.id}
              className={`rounded-xl border transition-colors duration-150 ${
                isLocked
                  ? "bg-[#19191b]/50 border-white/[0.06] opacity-65"
                  : isPassed
                  ? "bg-[#19191b] border-[#4cc38a]/30"
                  : "bg-[#19191b] border-white/[0.1]"
              }`}
            >
              <div
                className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 cursor-pointer"
                onClick={() => setExpandedId(isOpen ? "" : mod.id)}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                      isPassed
                        ? "bg-[#4cc38a]/10 border-[#4cc38a]/30 text-[#4cc38a]"
                        : isLocked
                        ? "bg-[#0f0f10] border-white/[0.06] text-[#55555c]"
                        : "bg-[#232325] border-white/[0.08] text-[#ededed]"
                    }`}
                  >
                    {isPassed ? (
                      <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
                    ) : isLocked ? (
                      <Lock className="w-4 h-4" strokeWidth={1.5} />
                    ) : (
                      <Unlock className="w-4 h-4" strokeWidth={1.5} />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-mono text-[#85858b] tabular-nums">
                        {String(mod.order).padStart(2, "0")}
                      </span>
                      <h3 className="text-sm font-medium text-[#ededed]">{mod.title}</h3>
                      {mod.badge && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md border ${
                            isPassed
                              ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#4cc38a]"
                              : "bg-[#0f0f10] border-white/[0.08] text-[#85858b]"
                          }`}
                        >
                          <Award className="w-3 h-3" strokeWidth={1.5} />
                          {mod.badge.name}
                        </span>
                      )}
                      {isPassed && (
                        <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-md bg-[#4cc38a]/10 text-[#4cc38a] border border-[#4cc38a]/25">
                          Passed · {mod.bestScore}/100
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {(mod.keyPatterns || []).map((pat) => (
                        <span
                          key={pat}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-[#0f0f10] border border-white/[0.06] text-[#85858b]"
                        >
                          {pat}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono tabular-nums text-[#85858b]">
                    {solvedCount}/{mod.problems?.length || 0}{" "}
                    {track === "dsa" ? "verified" : "studied"}
                  </span>
                  <button
                    disabled={isLocked || startingModuleId === mod.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartGatekeeper(mod);
                    }}
                    className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-xs font-medium transition-colors duration-150 ${
                      isLocked
                        ? "bg-[#0f0f10] text-[#55555c] cursor-not-allowed border border-white/[0.06]"
                        : isPassed
                        ? "bg-[#232325] hover:bg-white/[0.1] text-[#ededed] border border-white/[0.08]"
                        : "bg-[#ededed] hover:bg-white text-[#141415]"
                    }`}
                  >
                    <Play className="w-3 h-3" strokeWidth={1.5} />
                    {startingModuleId === mod.id
                      ? "Starting..."
                      : isLocked
                      ? "Locked"
                      : isPassed
                      ? "Retake gatekeeper"
                      : "Start gatekeeper"}
                  </button>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                  )}
                </div>
              </div>

              {isOpen && (
                <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-white/[0.06] space-y-3">
                  <p className="text-xs font-medium text-[#85858b]">
                    {track === "dsa"
                      ? "Blind 75 problems — code submission and AI verification required"
                      : "System design study topics"}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(mod.problems || [])
                      .filter((prob) => {
                        if (track !== "dsa") return true;
                        const q = searchQuery.trim().toLowerCase();
                        const solved = (mod.solvedProblems || []).includes(prob.id);
                        if (
                          q &&
                          !prob.title.toLowerCase().includes(q) &&
                          !String(prob.pattern || "").toLowerCase().includes(q)
                        ) {
                          return false;
                        }
                        if (difficultyFilter === "Unsolved") return !solved;
                        if (difficultyFilter !== "All") return prob.difficulty === difficultyFilter;
                        return true;
                      })
                      .map((prob) => {
                      const solved = (mod.solvedProblems || []).includes(prob.id);

                      if (track === "dsa") {
                        return (
                          <div
                            key={prob.id}
                            className={`flex items-center justify-between gap-3 p-3 rounded-lg border transition-colors duration-150 ${
                              solved
                                ? "bg-[#0f0f10] border-[#4cc38a]/30"
                                : "bg-[#0f0f10] border-white/[0.08] hover:border-white/[0.16]"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                {solved && (
                                  <CheckCircle2
                                    className="w-3.5 h-3.5 text-[#4cc38a] shrink-0"
                                    strokeWidth={1.5}
                                  />
                                )}
                                <p className="text-xs font-medium text-[#ededed] truncate">
                                  {prob.title}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                <span
                                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                                    prob.difficulty === "Hard"
                                      ? "bg-[#e5484d]/15 text-[#e5484d]"
                                      : prob.difficulty === "Medium"
                                      ? "bg-[#e5a84b]/15 text-[#e5a84b]"
                                      : "bg-[#4cc38a]/15 text-[#4cc38a]"
                                  }`}
                                >
                                  {prob.difficulty}
                                </span>
                                <span className="text-[11px] text-[#85858b] truncate">
                                  {prob.pattern}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <a
                                href={prob.leetcodeUrl}
                                target="_blank"
                                rel="noreferrer"
                                title="Open on LeetCode"
                                className="p-1.5 rounded-md bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150"
                              >
                                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                              </a>
                              <button
                                disabled={isLocked}
                                onClick={() => onOpenProblemSolver?.(mod.id, prob)}
                                className={`h-7 px-2.5 rounded-md text-[11px] font-medium transition-colors duration-150 ${
                                  isLocked
                                    ? "bg-[#19191b] text-[#55555c] cursor-not-allowed"
                                    : solved
                                    ? "bg-[#4cc38a]/10 hover:bg-[#4cc38a]/20 text-[#4cc38a] border border-[#4cc38a]/25"
                                    : "bg-[#232325] hover:bg-white/[0.12] text-[#ededed] border border-white/[0.08]"
                                }`}
                              >
                                {solved ? "Verified" : "Solve"}
                              </button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <label
                          key={prob.id}
                          className={`flex items-center justify-between gap-3 p-3 rounded-lg border cursor-pointer transition-colors duration-150 ${
                            solved
                              ? "bg-[#0f0f10] border-[#4cc38a]/30"
                              : "bg-[#0f0f10] border-white/[0.08] hover:border-white/[0.16]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={solved}
                              disabled={isLocked}
                              onChange={() => onToggleProblem(mod.id, prob.id)}
                              className="accent-[#3b82f6] w-3.5 h-3.5 rounded"
                            />
                            <div className="min-w-0">
                              <p
                                className={`text-xs font-medium truncate ${
                                  solved ? "text-[#85858b] line-through" : "text-[#ededed]"
                                }`}
                              >
                                {prob.title}
                              </p>
                              <p className="text-[11px] text-[#85858b]">{prob.pattern}</p>
                            </div>
                          </div>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#19191b] border border-white/[0.06] text-[#a1a1a6] shrink-0">
                            {prob.difficulty}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  <div className="bg-[#0f0f10] border border-white/[0.06] rounded-lg px-3.5 py-2.5 text-xs text-[#85858b]">
                    <span className="text-[#ededed] font-medium">Checkpoint gatekeeper: </span>
                    {mod.gatekeeper?.title} —{" "}
                    {isLocked
                      ? "Pass the previous checkpoint to unlock."
                      : "Start the gatekeeper interview to earn this checkpoint badge."}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
