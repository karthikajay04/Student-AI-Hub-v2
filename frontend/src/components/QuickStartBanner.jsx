import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Circle, X, ListChecks } from "lucide-react";
import { apiClient } from "../api";

export default function QuickStartBanner() {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem("quickstart_dismissed") === "1"
  );
  const [status, setStatus] = useState({ hasKey: false, hasDoc: false, hasInterview: false });

  useEffect(() => {
    if (dismissed) return;
    Promise.allSettled([
      apiClient.get("/api/keys"),
      apiClient.get("/api/rag/documents"),
      apiClient.get("/api/interview/analytics"),
    ]).then(([keysRes, docsRes, analyticsRes]) => {
      const hasKey =
        keysRes.status === "fulfilled" &&
        (keysRes.value.data.keys || []).some((k) => k.configured);
      const hasDoc =
        docsRes.status === "fulfilled" &&
        (docsRes.value.data.documents || []).length > 0;
      const hasInterview =
        analyticsRes.status === "fulfilled" &&
        (analyticsRes.value.data.totalInterviews || 0) > 0;
      setStatus({ hasKey, hasDoc, hasInterview });
    });
  }, [dismissed]);

  if (dismissed) return null;

  const steps = [
    {
      index: "01",
      done: status.hasKey,
      label: "Connect an AI key (Gemini / Ollama)",
      path: "/profile?tab=keys",
    },
    {
      index: "02",
      done: status.hasDoc,
      label: "Index a PDF or YouTube lecture",
      path: "/tools/knowledge-hub",
    },
    {
      index: "03",
      done: status.hasInterview,
      label: "Complete Module 1 gatekeeper interview",
      path: "/tools/interview-prep",
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;

  return (
    <div className="max-w-5xl mx-auto mb-6 rounded-2xl border border-[#d9d6d0] bg-white/85 backdrop-blur-md p-4 space-y-3 shadow-[0_8px_24px_-18px_rgba(90,78,62,0.22)]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-[#171717] tabular-nums">
          <ListChecks className="w-4 h-4 text-[#ff7a2f]" strokeWidth={1.6} />
          Quick-start checklist ({completedCount}/3)
          <span className="text-[11px] font-normal text-[#74716c] hidden sm:inline">
            · Press{" "}
            <kbd className="px-1.5 py-0.5 rounded bg-[#f8f7f3] border border-[#d9d6d0] font-mono text-[10px] text-[#171717]">
              Ctrl K
            </kbd>{" "}
            anytime to jump between tools
          </span>
        </div>
        <button
          onClick={() => {
            localStorage.setItem("quickstart_dismissed", "1");
            setDismissed(true);
          }}
          aria-label="Dismiss quick start"
          className="text-[#74716c] hover:text-[#171717] p-1 rounded-full hover:bg-black/5 transition-colors duration-150"
        >
          <X className="w-4 h-4" strokeWidth={1.6} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {steps.map((s) => (
          <button
            key={s.label}
            onClick={() => navigate(s.path)}
            className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left text-xs font-medium transition-colors duration-150 ${
              s.done
                ? "bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]"
                : "bg-[#f8f7f3] hover:bg-white border-[#d9d6d0] hover:border-[#ff7a2f]/50 text-[#171717]"
            }`}
          >
            {s.done ? (
              <CheckCircle2 className="w-4 h-4 text-[#16a34a] shrink-0" strokeWidth={1.6} />
            ) : (
              <Circle className="w-4 h-4 text-[#a8a399] shrink-0" strokeWidth={1.6} />
            )}
            <span className="font-mono text-[10px] text-[#74716c]">{s.index}</span>
            <span className="truncate">{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
