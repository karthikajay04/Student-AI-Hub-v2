import React, { useEffect, useRef, useState } from "react";
import {
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  ListChecks,
  Loader2,
  Check,
} from "lucide-react";
import { apiClient } from "../../api";

export default function RoadmapDeveloper() {
  const [items, setItems] = useState([]);
  const [newTitle, setNewTitle] = useState("");
  const [subInputs, setSubInputs] = useState({});
  const [service, setService] = useState("nemotron");
  const [loading, setLoading] = useState(true);
  const [generatingId, setGeneratingId] = useState(null);
  const [error, setError] = useState("");
  const saveTimersRef = useRef({});

  const loadItems = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiClient.get("/api/roadmap");
      setItems((res.data.items || []).map((it) => ({ ...it, subTasks: it.subTasks || [] })));
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load roadmap items.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
    return () => {
      Object.values(saveTimersRef.current).forEach((t) => clearTimeout(t));
    };
  }, []);

  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setError("");
    try {
      const res = await apiClient.post("/api/roadmap", { title: newTitle.trim() });
      const created = res.data.item;
      if (created) {
        setItems((prev) => [{ ...created, subTasks: created.subTasks || [] }, ...prev]);
        setNewTitle("");
      } else {
        await loadItems();
      }
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create milestone.");
    }
  };

  const handleDeleteItem = async (id) => {
    setError("");
    try {
      await apiClient.delete(`/api/roadmap/${id}`);
      setItems((prev) => prev.filter((it) => it.id !== id));
    } catch (err) {
      setError(err.response?.data?.error || "Failed to delete milestone.");
    }
  };

  const handleToggleExpand = async (id) => {
    const target = items.find((it) => it.id === id);
    const nextExpanded = target ? !target.expanded : true;
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, expanded: nextExpanded } : it)));
    try {
      await apiClient.put(`/api/roadmap/${id}`, { expanded: nextExpanded });
    } catch {
      // non-critical UI state
    }
  };

  const handleNotesChange = (id, nextNotes) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, notes: nextNotes } : it)));
    if (saveTimersRef.current[id]) clearTimeout(saveTimersRef.current[id]);
    saveTimersRef.current[id] = setTimeout(async () => {
      try {
        await apiClient.put(`/api/roadmap/${id}`, { notes: nextNotes });
      } catch (err) {
        setError(err.response?.data?.error || "Could not save note.");
      }
    }, 600);
  };

  const handleAddSubtask = async (itemId) => {
    const text = (subInputs[itemId] || "").trim();
    if (!text) return;
    setError("");
    try {
      const res = await apiClient.post(`/api/roadmap/${itemId}/subtask`, { text });
      const st = res.data.subtask;
      if (st) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === itemId ? { ...it, subTasks: [...it.subTasks, st] } : it
          )
        );
        setSubInputs((prev) => ({ ...prev, [itemId]: "" }));
      }
    } catch (err) {
      setError(err.response?.data?.error || "Failed to add subtask.");
    }
  };

  const handleToggleSubtask = async (itemId, subId) => {
    try {
      const res = await apiClient.put(`/api/roadmap/subtask/${subId}`);
      const updated = res.data.subtask;
      if (updated) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === itemId
              ? { ...it, subTasks: it.subTasks.map((t) => (t.id === subId ? updated : t)) }
              : it
          )
        );
      }
    } catch (err) {
      setError(err.response?.data?.error || "Failed to update subtask.");
    }
  };

  const handleDeleteSubtask = async (itemId, subId) => {
    try {
      await apiClient.delete(`/api/roadmap/subtask/${subId}`);
      setItems((prev) =>
        prev.map((it) =>
          it.id === itemId
            ? { ...it, subTasks: it.subTasks.filter((t) => t.id !== subId) }
            : it
        )
      );
    } catch (err) {
      setError(err.response?.data?.error || "Failed to delete subtask.");
    }
  };

  const handleGeneratePlan = async (item) => {
    setGeneratingId(item.id);
    setError("");
    try {
      const res = await apiClient.post("/api/roadmap/generate", {
        title: item.title,
        service,
      });
      const { tasks = [], notes = "" } = res.data;

      if (notes) {
        await apiClient.put(`/api/roadmap/${item.id}`, { notes, expanded: true });
      }
      for (const taskText of tasks) {
        await apiClient.post(`/api/roadmap/${item.id}/subtask`, { text: taskText });
      }
      await loadItems();
    } catch (err) {
      setError(err.response?.data?.error || "AI breakdown failed. Check your API key in Profile.");
    } finally {
      setGeneratingId(null);
    }
  };

  return (
    <div className="p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form onSubmit={handleAddItem} className="flex flex-wrap gap-2 flex-1 min-w-[260px]">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add a study milestone (e.g., Distributed Systems, Dynamic Programming)..."
            className="flex-1 min-w-[220px] h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3.5 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newTitle.trim()}
            className="h-9 px-3.5 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-40 text-[#141415] text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            Add milestone
          </button>
        </form>

        <select
          value={service}
          onChange={(e) => setService(e.target.value)}
          className="h-9 bg-[#0f0f10] border border-white/[0.08] rounded-lg px-2.5 text-xs text-[#ededed] focus:outline-none focus:border-[#3b82f6]"
        >
          <option value="gemini">Gemini 2.0</option>
          <option value="openrouter">Meta Muse Ember (Free)</option>
          <option value="nemotron">NVIDIA Nemotron 3.5 (Free)</option>
          <option value="gemma4">Google Gemma 4 26B (Free)</option>
          <option value="ollama">Ollama</option>
        </select>
      </div>

      {error && (
        <div className="bg-[#0f0f10] border border-[#e5484d]/30 text-[#e5484d] rounded-lg px-3.5 py-2.5 text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-xs text-[#85858b] py-10 text-center">Loading roadmaps...</p>
      ) : items.length === 0 ? (
        <div className="bg-[#0f0f10] border border-white/[0.08] rounded-xl p-10 text-center space-y-1.5">
          <p className="text-sm font-medium text-[#ededed]">No study milestones yet</p>
          <p className="text-xs text-[#85858b]">
            Add a topic above, then click Auto-plan steps to generate a structured checklist.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const total = item.subTasks.length;
            const done = item.subTasks.filter((t) => t.done).length;
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;
            const isGen = generatingId === item.id;

            return (
              <div
                key={item.id}
                className="bg-[#0f0f10] border border-white/[0.08] rounded-xl overflow-hidden"
              >
                <div
                  onClick={() => handleToggleExpand(item.id)}
                  className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-white/[0.02] transition-colors duration-150"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-sm font-medium text-[#ededed] truncate">{item.title}</h3>
                      <span className="text-[11px] font-mono tabular-nums text-[#85858b] shrink-0">
                        {done}/{total}
                      </span>
                    </div>
                    <div className="w-full max-w-xs h-1 bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#4cc38a] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isGen}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleGeneratePlan(item);
                      }}
                      className="h-7 px-2.5 rounded-md bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-xs font-medium text-[#ededed] inline-flex items-center gap-1.5 disabled:opacity-40 transition-colors duration-150"
                    >
                      {isGen ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#3b82f6]" />
                      ) : (
                        <ListChecks className="w-3.5 h-3.5 text-[#3b82f6]" strokeWidth={1.5} />
                      )}
                      {isGen ? "Planning..." : "Auto-plan steps"}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteItem(item.id);
                      }}
                      className="p-1.5 rounded-md text-[#85858b] hover:text-[#e5484d] hover:bg-[#e5484d]/10 transition-colors duration-150"
                      aria-label="Delete milestone"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>

                    {item.expanded ? (
                      <ChevronUp className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                    )}
                  </div>
                </div>

                {item.expanded && (
                  <div className="px-4 pb-4 pt-3 border-t border-white/[0.06] space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[11px] text-[#85858b]">
                        Study notes (auto-saved)
                      </label>
                      <textarea
                        rows={3}
                        value={item.notes || ""}
                        onChange={(e) => handleNotesChange(item.id, e.target.value)}
                        placeholder="Add overview notes, links, or key formulas..."
                        className="w-full bg-[#141415] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-2">
                      <p className="text-[11px] text-[#85858b]">Subtasks</p>
                      {item.subTasks.map((st) => (
                        <div
                          key={st.id}
                          className="flex items-center justify-between gap-2 bg-[#141415] border border-white/[0.06] rounded-lg px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleSubtask(item.id, st.id)}
                            className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                          >
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                st.done
                                  ? "bg-[#4cc38a] border-[#4cc38a] text-[#141415]"
                                  : "border-white/[0.2]"
                              }`}
                            >
                              {st.done && <Check className="w-3 h-3" strokeWidth={2.5} />}
                            </span>
                            <span
                              className={`text-xs truncate ${
                                st.done ? "text-[#85858b] line-through" : "text-[#ededed]"
                              }`}
                            >
                              {st.text}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSubtask(item.id, st.id)}
                            className="p-1 text-[#55555c] hover:text-[#e5484d] transition-colors duration-150 shrink-0"
                            aria-label="Remove subtask"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      ))}

                      <div className="flex gap-2 pt-1">
                        <input
                          value={subInputs[item.id] || ""}
                          onChange={(e) =>
                            setSubInputs((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddSubtask(item.id);
                            }
                          }}
                          placeholder="Add a subtask..."
                          className="flex-1 h-8 bg-[#141415] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddSubtask(item.id)}
                          className="h-8 px-3 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-[#ededed] transition-colors duration-150"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
