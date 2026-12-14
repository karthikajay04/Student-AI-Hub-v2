import React, { useMemo, useState } from "react";
import {
  Check,
  X,
  RotateCcw,
  Columns2,
  AlignJustify,
  Edit3,
  Download,
  FilePlus2,
  FileX2,
  FileDiff,
} from "lucide-react";
import { buildSideBySideRows, computeLineDiff } from "../../../utils/lineDiff";
import { downloadPatchedFile } from "../../../utils/workspaceFs";

export default function DiffReviewPanel({
  pendingEdits = [],
  activeEditId,
  onSelectEdit,
  onUpdateProposedContent,
  onApproveMerge,
  onRejectEdit,
  onMergeAll,
  undoStack = [],
  onUndoLastMerge,
  readOnly = false,
}) {
  const [viewMode, setViewMode] = useState("unified"); // 'unified' | 'split'
  const [editingManually, setEditingManually] = useState(false);

  const activeEdit =
    pendingEdits.find((e) => e.id === activeEditId) || pendingEdits[0] || null;

  const diff = useMemo(() => {
    if (!activeEdit) return null;
    if (activeEdit.kind === "delete") {
      return computeLineDiff(activeEdit.oldContent || "", "");
    }
    return computeLineDiff(activeEdit.oldContent || "", activeEdit.newContent || "");
  }, [activeEdit?.id, activeEdit?.oldContent, activeEdit?.newContent, activeEdit?.kind]);

  const splitRows = useMemo(
    () => (diff ? buildSideBySideRows(diff.rows) : []),
    [diff]
  );

  if (!activeEdit) {
    return (
      <div className="bg-[#0c0c0d] h-full flex flex-col items-center justify-center p-8 text-center space-y-3">
        <FileDiff className="w-7 h-7 text-[#55555c]" strokeWidth={1.5} />
        <p className="text-sm font-medium text-[#ededed]">No pending edits</p>
        <p className="text-xs text-[#85858b] max-w-sm leading-relaxed">
          When the coding agent proposes a fix or new file, it appears here for diff inspection before touching disk.
        </p>
        {undoStack.length > 0 && (
          <button
            type="button"
            onClick={onUndoLastMerge}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-[#ededed] transition-colors duration-150"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            Undo last merge ({undoStack[undoStack.length - 1].path})
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-[#0c0c0d] flex flex-col h-full overflow-hidden">
      {/* Top Bar: Pending Files Tabs & Bulk Merge */}
      <div className="px-3.5 py-2 border-b border-white/[0.07] bg-[#0c0c0d] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
          {pendingEdits.map((ed) => {
            const active = ed.id === activeEdit.id;
            return (
              <button
                key={ed.id}
                type="button"
                onClick={() => {
                  onSelectEdit(ed.id);
                  setEditingManually(false);
                }}
                className={`h-7 px-2.5 rounded-md text-xs font-mono inline-flex items-center gap-1.5 shrink-0 transition-colors duration-150 ${
                  active
                    ? "bg-[#232325] text-[#ededed] border border-white/[0.1]"
                    : "text-[#85858b] hover:text-[#ededed] border border-transparent"
                }`}
              >
                {ed.kind === "create" ? (
                  <FilePlus2 className="w-3 h-3 text-[#4cc38a]" strokeWidth={1.5} />
                ) : ed.kind === "delete" ? (
                  <FileX2 className="w-3 h-3 text-[#e5484d]" strokeWidth={1.5} />
                ) : (
                  <FileDiff className="w-3 h-3 text-[#3b82f6]" strokeWidth={1.5} />
                )}
                {ed.path.split("/").pop()}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {undoStack.length > 0 && (
            <button
              type="button"
              onClick={onUndoLastMerge}
              title={`Undo last merge (${undoStack[undoStack.length - 1].path})`}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[11px] text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
              Undo
            </button>
          )}
          {pendingEdits.length > 1 && !readOnly && (
            <button
              type="button"
              onClick={onMergeAll}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] font-medium text-[#ededed] transition-colors duration-150"
            >
              Merge all ({pendingEdits.length})
            </button>
          )}
        </div>
      </div>

      {/* File Header & Diff Controls */}
      <div className="px-4 py-2.5 border-b border-white/[0.06] bg-[#141415] flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-[#ededed] truncate">{activeEdit.path}</span>
            {diff && (
              <span className="text-[11px] font-mono tabular-nums shrink-0">
                <span className="text-[#4cc38a]">+{diff.added}</span>{" "}
                <span className="text-[#e5484d]">-{diff.removed}</span>
              </span>
            )}
          </div>
          {activeEdit.summary && (
            <p className="text-[11px] text-[#85858b] truncate mt-0.5">{activeEdit.summary}</p>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {activeEdit.kind !== "delete" && (
            <button
              type="button"
              onClick={() => setEditingManually((v) => !v)}
              className={`h-7 px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 border transition-colors duration-150 ${
                editingManually
                  ? "bg-[#232325] border-[#3b82f6]/50 text-[#ededed]"
                  : "bg-[#19191b] border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed]"
              }`}
            >
              <Edit3 className="w-3 h-3" strokeWidth={1.5} />
              {editingManually ? "View diff" : "Edit"}
            </button>
          )}

          {!editingManually && (
            <div className="flex bg-[#0f0f10] border border-white/[0.08] rounded-md p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("unified")}
                title="Unified diff"
                className={`h-6 px-2 rounded text-[11px] inline-flex items-center gap-1 ${
                  viewMode === "unified"
                    ? "bg-[#232325] text-[#ededed]"
                    : "text-[#85858b] hover:text-[#ededed]"
                }`}
              >
                <AlignJustify className="w-3 h-3" strokeWidth={1.5} />
                Unified
              </button>
              <button
                type="button"
                onClick={() => setViewMode("split")}
                title="Side-by-side diff"
                className={`h-6 px-2 rounded text-[11px] inline-flex items-center gap-1 ${
                  viewMode === "split"
                    ? "bg-[#232325] text-[#ededed]"
                    : "text-[#85858b] hover:text-[#ededed]"
                }`}
              >
                <Columns2 className="w-3 h-3" strokeWidth={1.5} />
                Split
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onRejectEdit(activeEdit.id)}
            className="h-7 px-2.5 rounded-md bg-[#19191b] hover:bg-[#e5484d]/15 border border-white/[0.08] hover:border-[#e5484d]/30 text-[#a1a1a6] hover:text-[#e5484d] text-[11px] font-medium inline-flex items-center gap-1 transition-colors duration-150"
          >
            <X className="w-3 h-3" strokeWidth={1.5} />
            Discard
          </button>

          {readOnly ? (
            <button
              type="button"
              onClick={() => downloadPatchedFile(activeEdit.path, activeEdit.newContent || "")}
              className="h-7 px-3 rounded-md bg-[#ededed] hover:bg-white text-[#141415] text-[11px] font-medium inline-flex items-center gap-1 transition-colors duration-150"
            >
              <Download className="w-3 h-3" strokeWidth={1.5} />
              Download patch
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onApproveMerge(activeEdit.id)}
              className="h-7 px-3 rounded-md bg-[#ededed] hover:bg-white text-[#141415] text-[11px] font-medium inline-flex items-center gap-1 transition-colors duration-150"
            >
              <Check className="w-3 h-3" strokeWidth={1.5} />
              Approve &amp; merge
            </button>
          )}
        </div>
      </div>

      {/* Diff / Manual Edit Body */}
      <div className="flex-1 overflow-auto bg-[#0f0f10] font-mono text-xs">
        {editingManually ? (
          <textarea
            value={activeEdit.newContent || ""}
            onChange={(e) => onUpdateProposedContent(activeEdit.id, e.target.value)}
            className="w-full h-full bg-[#0f0f10] p-4 text-xs font-mono text-[#ededed] focus:outline-none resize-none leading-relaxed"
          />
        ) : viewMode === "unified" ? (
          <table className="w-full border-collapse">
            <tbody>
              {(diff?.rows || []).map((row, idx) => (
                <tr
                  key={idx}
                  className={
                    row.type === "add"
                      ? "bg-[#4cc38a]/10 text-[#d1fae5]"
                      : row.type === "remove"
                      ? "bg-[#e5484d]/10 text-[#fecaca]"
                      : "text-[#a1a1a6]"
                  }
                >
                  <td className="w-10 px-2 py-0.5 text-right select-none text-[10px] text-[#55555c] tabular-nums border-r border-white/[0.04]">
                    {row.oldLine ?? ""}
                  </td>
                  <td className="w-10 px-2 py-0.5 text-right select-none text-[10px] text-[#55555c] tabular-nums border-r border-white/[0.04]">
                    {row.newLine ?? ""}
                  </td>
                  <td className="w-5 text-center select-none text-[11px] font-medium">
                    {row.type === "add" ? (
                      <span className="text-[#4cc38a]">+</span>
                    ) : row.type === "remove" ? (
                      <span className="text-[#e5484d]">-</span>
                    ) : (
                      ""
                    )}
                  </td>
                  <td className="px-2 py-0.5 whitespace-pre-wrap break-all">{row.text || " "}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full border-collapse table-fixed">
            <tbody>
              {splitRows.map((pair, idx) => (
                <tr key={idx} className="border-b border-white/[0.02]">
                  <td className="w-9 px-1.5 py-0.5 text-right select-none text-[10px] text-[#55555c] tabular-nums border-r border-white/[0.04]">
                    {pair.left?.oldLine ?? ""}
                  </td>
                  <td
                    className={`w-1/2 px-2 py-0.5 whitespace-pre-wrap break-all border-r border-white/[0.06] ${
                      pair.left?.type === "remove"
                        ? "bg-[#e5484d]/10 text-[#fecaca]"
                        : "text-[#a1a1a6]"
                    }`}
                  >
                    {pair.left?.text ?? ""}
                  </td>
                  <td className="w-9 px-1.5 py-0.5 text-right select-none text-[10px] text-[#55555c] tabular-nums border-r border-white/[0.04]">
                    {pair.right?.newLine ?? ""}
                  </td>
                  <td
                    className={`w-1/2 px-2 py-0.5 whitespace-pre-wrap break-all ${
                      pair.right?.type === "add"
                        ? "bg-[#4cc38a]/10 text-[#d1fae5]"
                        : "text-[#a1a1a6]"
                    }`}
                  >
                    {pair.right?.text ?? ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
