import React, { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Search, ListChecks, Loader2 } from "lucide-react";
import { apiClient } from "../../../api";

export default function ToDoList() {
  const [notes, setNotes] = useState([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiClient
      .get("/api/notes")
      .then((res) => {
        if (active) setNotes(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.error || "Failed to load notes.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!content.trim()) return;
    setError("");
    try {
      const res = await apiClient.post("/api/notes", {
        title: title.trim() || "Study Note",
        content: content.trim(),
      });
      setNotes((prev) => [res.data, ...prev]);
      setTitle("");
      setContent("");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to save note.");
    }
  };

  const handleDeleteNote = async (id) => {
    setError("");
    try {
      await apiClient.delete(`/api/notes/${id}`);
      setNotes((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      setError(err.response?.data?.error || "Failed to delete note.");
    }
  };

  const handleBreakdownWithAI = async () => {
    const seed = (content || title).trim();
    if (!seed || generating) return;
    setGenerating(true);
    setError("");
    try {
      const res = await apiClient.post("/api/roadmap/generate", {
        title: seed,
        service: "gemini",
      });
      const bullets = (res.data.tasks || []).map((t) => `- ${t}`).join("\n");
      if (bullets) {
        setContent(bullets);
      }
    } catch (err) {
      setError(err.response?.data?.error || "AI breakdown failed. Check your API key in Profile.");
    } finally {
      setGenerating(false);
    }
  };

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        String(n.title || "").toLowerCase().includes(q) ||
        String(n.content || "").toLowerCase().includes(q)
    );
  }, [notes, search]);

  return (
    <div className="p-5 sm:p-6 space-y-5">
      <form
        onSubmit={handleAddNote}
        className="bg-[#0f0f10] border border-white/[0.08] rounded-xl p-4 space-y-3"
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Note title (optional)"
          className="w-full h-9 bg-[#141415] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs font-medium text-[#ededed] placeholder-[#55555c] focus:outline-none"
        />
        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write a study note, checklist, or topic to break down..."
          className="w-full bg-[#141415] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none resize-none leading-relaxed"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleBreakdownWithAI}
            disabled={generating || !(content.trim() || title.trim())}
            className="h-8 px-3 rounded-lg bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] disabled:opacity-40 text-xs font-medium text-[#ededed] inline-flex items-center gap-1.5 transition-colors duration-150"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#3b82f6]" />
            ) : (
              <ListChecks className="w-3.5 h-3.5 text-[#3b82f6]" strokeWidth={1.5} />
            )}
            {generating ? "Breaking down..." : "Break into checklist"}
          </button>

          <button
            type="submit"
            disabled={!content.trim()}
            className="h-8 px-3.5 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-40 text-[#141415] text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            Save note
          </button>
        </div>
      </form>

      {error && (
        <div className="bg-[#0f0f10] border border-[#e5484d]/30 text-[#e5484d] rounded-lg px-3.5 py-2.5 text-xs">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-[#85858b] font-mono tabular-nums">
          {filteredNotes.length} saved {filteredNotes.length === 1 ? "note" : "notes"}
        </span>
        <div className="relative w-56">
          <Search
            className="w-3.5 h-3.5 text-[#85858b] absolute left-2.5 top-1/2 -translate-y-1/2"
            strokeWidth={1.5}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes..."
            className="w-full h-8 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg pl-8 pr-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-[#85858b] py-8 text-center">Loading notes...</p>
      ) : filteredNotes.length === 0 ? (
        <div className="bg-[#0f0f10] border border-white/[0.08] rounded-xl p-10 text-center text-xs text-[#85858b]">
          No notes saved yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredNotes.map((note) => (
            <div
              key={note.id}
              className="bg-[#0f0f10] border border-white/[0.08] rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-medium text-[#ededed] break-words">
                    {note.title || "Untitled Note"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(note.id)}
                    className="p-1 text-[#55555c] hover:text-[#e5484d] transition-colors duration-150 shrink-0"
                    aria-label="Delete note"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </div>
                <p className="text-xs text-[#a1a1a6] whitespace-pre-wrap leading-relaxed break-words">
                  {note.content}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
