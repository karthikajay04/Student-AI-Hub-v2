import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Activity } from "lucide-react";
import { apiClient } from "../../api";
import ToolLayout from "./shared/ToolLayout";
import HistoryDrawer from "./shared/HistoryDrawer";
import { useToolHistory } from "../../hooks/useToolHistory";

export default function TelemetryDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all"); // 'all' | 'success' | 'error'

  const history = useToolHistory("all");

  const loadTelemetry = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await apiClient.get("/api/telemetry");
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load AI Gateway telemetry.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTelemetry(false);
  }, [loadTelemetry]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => loadTelemetry(true), 10000);
    return () => clearInterval(id);
  }, [autoRefresh, loadTelemetry]);

  const ov = data?.overview;
  const providers = data?.gateway?.providers || [];
  const cacheInfo = data?.gateway?.cache || null;
  const recent = data?.recent || [];

  const providerStatsMap = useMemo(() => {
    const map = new Map();
    for (const row of data?.providers || []) {
      map.set(row.provider, row);
    }
    return map;
  }, [data?.providers]);

  const filteredRecent = useMemo(() => {
    if (statusFilter === "all") return recent;
    return recent.filter((r) =>
      statusFilter === "success" ? r.status === "success" : r.status !== "success"
    );
  }, [recent, statusFilter]);

  return (
    <ToolLayout
      title="Telemetry"
      fullBleed
      badge="AI Gateway"
      onOpenHistory={() => setHistoryOpen(true)}
      historyCount={history.items.length}
      rightActions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border text-[12px] font-medium transition-colors duration-150 ${
              autoRefresh
                ? "bg-[#1a1a1d] border-[#4cc38a]/40 text-[#4cc38a]"
                : "bg-transparent border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed]"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                autoRefresh ? "bg-[#4cc38a]" : "bg-[#55555c]"
              }`}
            />
            Live 10s
          </button>

          <button
            type="button"
            onClick={() => loadTelemetry(false)}
            className="inline-flex items-center gap-1.5 h-7 px-3 bg-[#ededed] hover:bg-white text-[#0c0c0d] rounded-md text-[12px] font-medium transition-colors duration-150"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.5}
            />
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      }
    >
      <div className="flex-1 min-h-0 overflow-y-auto">
        {error && (
          <div className="border-b border-[#e5484d]/30 bg-[#121214] text-[#e5484d] px-6 py-3 text-xs">
            {error}
          </div>
        )}

        {ov && (
          <div className="grid grid-cols-2 md:grid-cols-4 border-b border-white/[0.07] divide-x divide-y divide-white/[0.07]">
            {[
              { label: "Total requests", value: ov.totalRequests, tone: "text-[#ededed]" },
              { label: "Success rate", value: `${ov.successRate}%`, tone: "text-[#4cc38a]" },
              { label: "Cache hit rate", value: `${ov.cacheHitRate}%`, tone: "text-[#ededed]" },
              { label: "Failover rate", value: `${ov.fallbackRate}%`, tone: "text-[#ededed]" },
              { label: "Avg latency", value: `${ov.avgLatencyMs} ms`, tone: "text-[#ededed]" },
              { label: "p95 latency", value: `${ov.p95LatencyMs} ms`, tone: "text-[#ededed]" },
              { label: "Avg TTFT", value: `${ov.avgTtftMs} ms`, tone: "text-[#ededed]" },
              {
                label: "Errors",
                value: ov.errorCount,
                tone: ov.errorCount > 0 ? "text-[#e5484d]" : "text-[#a1a1a6]",
              },
            ].map((kpi) => (
              <div key={kpi.label} className="px-6 py-4 bg-[#0c0c0d]">
                <p className="text-[11px] text-[#6e6e73]">{kpi.label}</p>
                <p className={`text-xl font-medium tracking-tight tabular-nums mt-1 ${kpi.tone}`}>
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="border-b border-white/[0.07] px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <h2 className="text-xs font-medium text-[#85858b] flex items-center gap-2">
              <Activity className="w-3.5 h-3.5" strokeWidth={1.5} />
              Provider circuit-breaker status
            </h2>
            <div className="flex items-center gap-3 text-[11px] font-mono text-[#6e6e73] tabular-nums">
              {cacheInfo && (
                <span>
                  LRU cache {cacheInfo.size}/{cacheInfo.maxEntries}
                </span>
              )}
              <span>{providers.length} providers</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5">
            {providers.map((p) => {
              const isOpen = p.circuit === "open";
              const isReady = !isOpen && p.configured;
              const stats = providerStatsMap.get(p.name);
              return (
                <div
                  key={p.name}
                  className="bg-[#121214] border border-white/[0.07] rounded-lg p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium capitalize text-xs text-[#ededed]">{p.name}</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#a1a1a6]">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isOpen ? "bg-[#e5484d]" : isReady ? "bg-[#4cc38a]" : "bg-[#55555c]"
                        }`}
                      />
                      {isOpen ? "Open" : isReady ? "Ready" : "No key"}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6e6e73] tabular-nums">
                    {p.supportsNativeStream ? "Native SSE" : "Chunked"} · {p.failures} failures
                  </p>
                  {stats && (
                    <p className="text-[11px] font-mono text-[#a1a1a6] tabular-nums pt-1 border-t border-white/[0.05]">
                      {stats.requests} req · avg {stats.avg_latency_ms} ms
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-6 py-5 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-3">
              <h2 className="text-xs font-medium text-[#85858b]">Recent requests</h2>
              <span className="text-[11px] font-mono text-[#6e6e73] tabular-nums">
                {filteredRecent.length} entries
              </span>
            </div>

            <div className="flex bg-[#121214] border border-white/[0.08] rounded-md p-0.5">
              {[
                { id: "all", label: "All" },
                { id: "success", label: "Success" },
                { id: "error", label: "Errors" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`h-6 px-2.5 rounded text-[11px] font-medium transition-colors duration-150 ${
                    statusFilter === f.id
                      ? "bg-[#232325] text-[#ededed]"
                      : "text-[#85858b] hover:text-[#ededed]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredRecent.length === 0 ? (
            <p className="text-xs text-[#6e6e73] py-6">
              {recent.length === 0
                ? "No AI requests recorded yet. Send a message in AI Agent or Code Studio to populate telemetry."
                : "No requests match the selected filter."}
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="text-[#6e6e73] border-b border-white/[0.07]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Endpoint</th>
                  <th className="py-2 pr-4 font-medium">Provider</th>
                  <th className="py-2 pr-4 font-medium">Flags</th>
                  <th className="py-2 pr-4 font-medium">Latency</th>
                  <th className="py-2 pr-4 font-medium">TTFT</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filteredRecent.map((r, idx) => (
                  <tr
                    key={r.id || idx}
                    className="text-[#ededed] hover:bg-white/[0.02] transition-colors duration-150"
                  >
                    <td className="py-2.5 pr-4 font-mono text-[#a1a1a6]">
                      <div>{r.endpoint}</div>
                      {r.error_message && (
                        <div
                          className="text-[10px] text-[#e5484d] mt-0.5 max-w-xs truncate"
                          title={r.error_message}
                        >
                          {r.error_message}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 capitalize">{r.actual_provider}</td>
                    <td className="py-2.5 pr-4 space-x-1.5">
                      {r.cache_hit && (
                        <span className="px-1.5 py-0.5 rounded bg-[#1a1a1d] border border-white/[0.08] text-[10px] font-mono text-[#a1a1a6]">
                          cache
                        </span>
                      )}
                      {r.fallback_used && (
                        <span className="px-1.5 py-0.5 rounded bg-[#3b82f6]/15 border border-[#3b82f6]/30 text-[10px] font-mono text-[#93c5fd]">
                          failover
                        </span>
                      )}
                      {!r.cache_hit && !r.fallback_used && (
                        <span className="text-[#55555c]">—</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-[#a1a1a6]">
                      {r.latency_ms} ms
                    </td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-[#a1a1a6]">
                      {r.ttft_ms != null ? `${r.ttft_ms} ms` : "—"}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={
                          r.status === "success" ? "text-[#4cc38a]" : "text-[#e5484d]"
                        }
                      >
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Global AI history"
        items={history.items}
        loading={history.loading}
        onSearch={(q) => history.fetchHistory(q, "all")}
        onDelete={history.deleteEntry}
        onClearAll={history.clearAll}
      />
    </ToolLayout>
  );
}
