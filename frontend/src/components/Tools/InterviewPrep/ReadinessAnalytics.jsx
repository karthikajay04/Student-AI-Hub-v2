import React from "react";
import { TrendingUp, Award, Target, Lightbulb, Clock } from "lucide-react";

export default function ReadinessAnalytics({ analytics }) {
  if (!analytics) {
    return (
      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-10 text-center text-sm text-[#85858b]">
        Loading readiness analytics...
      </div>
    );
  }

  const deltaSign = analytics.deltaScore > 0 ? "+" : "";

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#85858b] flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            Start → now
          </p>
          <div className="flex items-baseline gap-2 mt-2 tabular-nums">
            <span className="text-base font-medium text-[#85858b]">
              {analytics.baselineScore}
            </span>
            <span className="text-[#55555c]">→</span>
            <span className="text-2xl font-medium tracking-tight text-[#ededed]">
              {analytics.currentReadiness}
            </span>
            <span
              className={`text-xs font-mono px-1.5 py-0.5 rounded ${
                analytics.deltaScore >= 0
                  ? "bg-[#4cc38a]/15 text-[#4cc38a]"
                  : "bg-[#e5484d]/15 text-[#e5484d]"
              }`}
            >
              {deltaSign}
              {analytics.deltaScore}
            </span>
          </div>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#85858b] flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
            Modules mastered
          </p>
          <p className="text-2xl font-medium tracking-tight text-[#ededed] tabular-nums mt-2">
            {analytics.passedModules}
            <span className="text-sm font-normal text-[#85858b]">
              {" "}
              / {analytics.totalModules}
            </span>
          </p>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#85858b] flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            Interview pass rate
          </p>
          <p className="text-2xl font-medium tracking-tight text-[#ededed] tabular-nums mt-2">
            {analytics.passRate}%
            <span className="text-xs font-normal text-[#85858b] ml-2">
              ({analytics.totalInterviews} runs)
            </span>
          </p>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#85858b] flex items-center gap-1.5">
            <Lightbulb className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            Avg hints / round
          </p>
          <p className="text-2xl font-medium tracking-tight text-[#ededed] tabular-nums mt-2">
            {analytics.avgHints}
          </p>
        </div>

        <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
          <p className="text-xs text-[#85858b] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            Avg solve time
          </p>
          <p className="text-2xl font-medium tracking-tight text-[#ededed] tabular-nums mt-2">
            {analytics.avgSolveMinutes || 0}
            <span className="text-xs font-normal text-[#85858b] ml-1">min</span>
          </p>
        </div>
      </div>

      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5">
        <h3 className="text-sm font-medium text-[#ededed] mb-4">
          Score progression timeline
        </h3>
        {analytics.timeline?.length === 0 ? (
          <p className="text-xs text-[#85858b]">
            Complete your first Gatekeeper or Company mock interview to plot your readiness curve.
          </p>
        ) : (
          <div className="flex items-end gap-3 h-40 pt-4 overflow-x-auto">
            {analytics.timeline.map((snap, idx) => (
              <div
                key={snap.id || idx}
                className="flex flex-col items-center gap-1.5 min-w-[52px]"
              >
                <span className="text-[11px] font-mono tabular-nums text-[#a1a1a6]">
                  {snap.overall_score}
                </span>
                <div className="w-8 bg-[#0f0f10] rounded-t-md h-24 flex items-end overflow-hidden border border-white/[0.08]">
                  <div
                    className={`w-full rounded-t-sm transition-all ${
                      snap.verdict === "PASS" ? "bg-[#4cc38a]" : "bg-[#3b82f6]"
                    }`}
                    style={{ height: `${Math.max(8, snap.overall_score)}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono text-[#85858b] truncate max-w-[56px] capitalize">
                  {snap.company}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5">
        <h3 className="text-sm font-medium text-[#ededed] mb-4">
          Topic mastery breakdown
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(analytics.moduleMastery || []).map((m) => (
            <div
              key={m.id}
              className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-medium text-[#ededed] truncate">{m.title}</span>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded capitalize shrink-0 ${
                    m.status === "passed"
                      ? "bg-[#4cc38a]/15 text-[#4cc38a]"
                      : m.status === "unlocked"
                      ? "bg-[#3b82f6]/15 text-[#93c5fd]"
                      : "bg-white/[0.04] text-[#85858b]"
                  }`}
                >
                  {m.status}
                </span>
              </div>
              <div className="w-full h-1 bg-white/[0.06] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    m.status === "passed" ? "bg-[#4cc38a]" : "bg-[#3b82f6]"
                  }`}
                  style={{ width: `${m.bestScore || 0}%` }}
                />
              </div>
              <p className="text-[11px] font-mono tabular-nums text-[#85858b]">
                Best {m.bestScore || 0}/100 · {m.attempts || 0} attempts
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
