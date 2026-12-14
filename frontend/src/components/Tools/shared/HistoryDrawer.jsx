import React, { useEffect, useState } from "react";
import { Clock, Search, Trash2, X, RotateCcw } from "lucide-react";

function formatRelativeTime(iso) {
  if (!iso) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

export default function HistoryDrawer({
  open,
  onClose,
  title = "History",
  items = [],
  loading = false,
  onSearch,
  onSelect,
  onDelete,
  onClearAll,
}) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    onSearch?.(val);
  };

  return (
    <div
      className="paper-theme fixed inset-0 z-[5005] flex justify-end bg-[#171717]/30 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-[#f8f7f3] border-l border-[#d9d6d0] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-14 px-5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 stroke-[1.5] text-[#85858b]" />
            <h2 className="text-[15px] font-medium text-[#ededed]">{title}</h2>
            <span className="font-mono text-[12px] text-[#85858b] tabular-nums">
              {items.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && onClearAll && (
              <button
                onClick={onClearAll}
                className="text-[12px] text-[#e5484d] hover:underline px-2 py-1"
              >
                Clear all
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close history"
              className="p-1.5 rounded-[8px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors duration-150"
            >
              <X className="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>
        </div>

        <div className="p-4 border-b border-white/[0.08]">
          <div className="relative">
            <Search className="w-4 h-4 stroke-[1.5] text-[#85858b] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={handleSearchChange}
              placeholder="Search"
              className="w-full h-9 bg-[#19191b] border border-white/[0.08] focus:border-[#3b82f6] rounded-[8px] pl-9 pr-3 text-[13px] text-[#ededed] placeholder-[#85858b] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loading ? (
            <p className="text-[13px] text-[#85858b] text-center py-8">Loading</p>
          ) : items.length === 0 ? (
            <div className="text-center py-12 px-4">
              <p className="text-[14px] text-[#a1a1a6]">No saved runs yet</p>
              <p className="text-[13px] text-[#85858b] mt-1">
                Completed runs appear here automatically
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="group bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] rounded-[12px] p-3.5 transition-colors duration-150 cursor-pointer"
                onClick={() => {
                  onSelect?.(item);
                  onClose();
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[13px] font-medium text-[#ededed] line-clamp-2 leading-snug">
                    {item.title}
                  </p>
                  {onDelete && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(item.id);
                      }}
                      aria-label="Delete item"
                      className="opacity-0 group-hover:opacity-100 p-1 text-[#85858b] hover:text-[#e5484d] rounded transition-opacity duration-150 shrink-0"
                    >
                      <Trash2 className="w-4 h-4 stroke-[1.5]" />
                    </button>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between font-mono text-[12px] text-[#85858b] tabular-nums">
                  <span>
                    {item.tool_type}
                    {item.provider ? ` · ${item.provider}` : ""}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <RotateCcw className="w-3.5 h-3.5 stroke-[1.5]" />
                    {formatRelativeTime(item.created_at)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
