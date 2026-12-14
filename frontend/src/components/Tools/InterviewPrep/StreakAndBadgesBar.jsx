import React from "react";
import { Flame, Trophy, CheckCircle2, Award } from "lucide-react";

function cellColor(count) {
  if (!count) return "bg-[#0f0f10] border-white/[0.06]";
  if (count === 1) return "bg-[#4cc38a]/30 border-[#4cc38a]/40";
  if (count === 2) return "bg-[#4cc38a]/65 border-[#4cc38a]/75";
  return "bg-[#4cc38a] border-[#4cc38a]";
}

export default function StreakAndBadgesBar({ streak }) {
  if (!streak) return null;

  const {
    currentStreak = 0,
    longestStreak = 0,
    totalSolved = 0,
    totalProblems = 0,
    heatmap = [],
    badges = [],
  } = streak;

  return (
    <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div className="flex flex-wrap items-center gap-6">
          <div className="space-y-0.5">
            <p className="text-xs text-[#85858b] flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
              Current streak
            </p>
            <p className="text-2xl font-medium tracking-tight text-[#ededed] tabular-nums">
              {currentStreak}
              <span className="text-xs font-normal text-[#85858b] ml-1">days</span>
            </p>
          </div>

          <div className="h-8 w-px bg-white/[0.08] hidden sm:block" />

          <div className="space-y-0.5">
            <p className="text-xs text-[#85858b] flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
              Best streak
            </p>
            <p className="text-2xl font-medium tracking-tight text-[#ededed] tabular-nums">
              {longestStreak}
              <span className="text-xs font-normal text-[#85858b] ml-1">days</span>
            </p>
          </div>

          <div className="h-8 w-px bg-white/[0.08] hidden sm:block" />

          <div className="space-y-0.5">
            <p className="text-xs text-[#85858b] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
              Verified solved
            </p>
            <p className="text-2xl font-medium tracking-tight text-[#4cc38a] tabular-nums">
              {totalSolved}
              <span className="text-xs font-normal text-[#85858b]"> / {totalProblems}</span>
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-mono text-[#85858b] text-right">
            12-week activity
          </p>
          <div className="grid grid-rows-7 grid-flow-col gap-1">
            {heatmap.map((cell) => (
              <div
                key={cell.date}
                title={`${cell.date}: ${cell.count} solved`}
                className={`w-3 h-3 rounded-[3px] border ${cellColor(cell.count)}`}
              />
            ))}
          </div>
        </div>
      </div>

      {badges.length > 0 && (
        <div className="pt-4 border-t border-white/[0.06] space-y-2.5">
          <p className="text-xs text-[#85858b] flex items-center gap-1.5 tabular-nums">
            <Award className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            Checkpoint badges ({badges.filter((b) => b.earned).length}/{badges.length} unlocked)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {badges.map((b) => (
              <div
                key={b.id}
                title={b.desc}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs transition-colors duration-150 ${
                  b.earned
                    ? "bg-[#4cc38a]/10 border-[#4cc38a]/25 text-[#ededed]"
                    : "bg-[#0f0f10] border-white/[0.06] text-[#55555c]"
                }`}
              >
                <Award
                  className={`w-3.5 h-3.5 ${b.earned ? "text-[#4cc38a]" : "text-[#55555c]"}`}
                  strokeWidth={1.5}
                />
                <span>{b.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
