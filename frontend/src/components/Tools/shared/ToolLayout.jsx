import React from "react";
import { History } from "lucide-react";
import { useWorkbench } from "./WorkbenchContext";
import WorkbenchTopNav from "./WorkbenchTopNav";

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
  const wb = useWorkbench();
  const isPaper = theme === "paper";
  const showSubHeader = Boolean(tabs.length > 0 || rightActions || onOpenHistory || badge);

  const mainColumn = (
    <div
      className={`flex-1 min-w-0 min-h-0 h-full flex flex-col overflow-hidden ${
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
      {/* Connected Sub-Header Strip fused directly below the Top Navbar */}
      {showSubHeader && (
        <div
          className={`h-11 shrink-0 px-4 sm:px-6 border-b flex items-center justify-between gap-4 ${
            isPaper
              ? "bg-white/70 border-[#e5e2dc] backdrop-blur-sm"
              : "bg-[#0c0c0d] border-white/[0.07]"
          }`}
        >
          <div className="flex items-center gap-4 min-w-0 h-full overflow-x-auto">
            {tabs.length > 0 ? (
              <nav className="flex items-center gap-1 h-full">
                {tabs.map((t) => {
                  const isActive = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onTabChange?.(t.id)}
                      className={`relative h-full px-3 text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors duration-150 ${
                        isPaper
                          ? isActive
                            ? "text-[#171717] font-semibold"
                            : "text-[#74716c] hover:text-[#171717]"
                          : isActive
                          ? "text-[#ededed]"
                          : "text-[#85858b] hover:text-[#ededed]"
                      }`}
                    >
                      <span>{t.label}</span>
                      {t.count != null && t.count > 0 && (
                        <span
                          className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full tabular-nums ${
                            isPaper
                              ? isActive
                                ? "bg-[#fff7ed] text-[#ea580c] border border-[#fed7aa]"
                                : "bg-[#f1efe9] text-[#74716c]"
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
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`text-[12px] font-semibold truncate ${
                    isPaper ? "text-[#171717]" : "text-[#ededed]"
                  }`}
                >
                  {title}
                </span>
                {badge && (
                  <span
                    className={`font-mono text-[11px] px-2 py-0.5 rounded-full ${
                      isPaper
                        ? "bg-[#f8f7f3] border border-[#d9d6d0] text-[#74716c]"
                        : "text-[#6e6e73]"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {rightActions}

            {onOpenHistory && (
              <button
                type="button"
                onClick={onOpenHistory}
                title="Session history"
                className={`h-7 px-2.5 rounded-full border text-[12px] inline-flex items-center gap-1.5 transition-colors duration-150 ${
                  isPaper
                    ? "bg-white hover:bg-[#f8f7f3] border-[#d9d6d0] text-[#57534e] hover:text-[#171717]"
                    : "bg-transparent hover:bg-white/[0.06] border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed]"
                }`}
              >
                <History className="w-3.5 h-3.5" strokeWidth={1.6} />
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
        </div>
      )}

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
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
            {subtitle && (
              <p
                className={`text-[13px] max-w-2xl -mt-1 ${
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

  // Inside MultiToolWorkbench, WorkbenchTopNav is already rendered once at the top
  if (wb.insideMultiHost) {
    return mainColumn;
  }

  // Standalone routes (/profile, /tools/collab/:projectId) share the exact same top navbar
  return (
    <div
      className={`h-screen w-screen overflow-hidden flex flex-col ${
        isPaper ? "bg-[#f8f7f3] text-[#171717]" : "bg-[#0c0c0d] text-[#ededed]"
      }`}
    >
      <WorkbenchTopNav customLabel={title} />
      {mainColumn}
    </div>
  );
}
