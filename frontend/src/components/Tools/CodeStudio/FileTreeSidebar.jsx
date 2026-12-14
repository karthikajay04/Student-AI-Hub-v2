import React, { useMemo, useState } from "react";
import {
  Folder,
  FolderOpen,
  FileCode2,
  ChevronRight,
  ChevronDown,
  ShieldOff,
  ShieldCheck,
  Search,
  RefreshCw,
  FolderPlus,
} from "lucide-react";
import { checkPathPolicy } from "../../../utils/aiPermissions";

function filterTree(nodes, query) {
  if (!query) return nodes;
  const q = query.toLowerCase();
  const out = [];
  for (const node of nodes) {
    if (node.kind === "file") {
      if (node.name.toLowerCase().includes(q) || node.path.toLowerCase().includes(q)) {
        out.push(node);
      }
    } else {
      const children = filterTree(node.children || [], query);
      if (children.length > 0 || node.name.toLowerCase().includes(q)) {
        out.push({ ...node, children });
      }
    }
  }
  return out;
}

function TreeRow({
  node,
  depth,
  expanded,
  onToggleDir,
  selectedPath,
  onSelectFile,
  pendingPaths,
  blockedPaths,
  ignorePatterns,
  onToggleBlock,
}) {
  const isDir = node.kind === "directory";
  const isOpen = Boolean(expanded[node.path]);
  const policy = checkPathPolicy(node.path, blockedPaths, ignorePatterns);
  const isExplicitlyBlocked = blockedPaths.includes(node.path);
  const hasPending = pendingPaths.has(node.path);
  const isSelected = selectedPath === node.path;

  return (
    <div>
      <div
        className={`group flex items-center justify-between gap-1.5 pr-2 py-1 rounded-md text-xs cursor-pointer transition-colors duration-150 ${
          isSelected
            ? "bg-[#232325] text-[#ededed]"
            : policy.blocked
            ? "text-[#55555c] hover:bg-white/[0.02]"
            : "text-[#a1a1a6] hover:bg-white/[0.04] hover:text-[#ededed]"
        }`}
        style={{ paddingLeft: `${depth * 14 + 8}px` }}
        onClick={() => (isDir ? onToggleDir(node.path) : onSelectFile(node.path))}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {isDir ? (
            isOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#85858b] shrink-0" strokeWidth={1.5} />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#85858b] shrink-0" strokeWidth={1.5} />
            )
          ) : (
            <span className="w-3.5 shrink-0" />
          )}

          {isDir ? (
            isOpen ? (
              <FolderOpen className="w-3.5 h-3.5 text-[#85858b] shrink-0" strokeWidth={1.5} />
            ) : (
              <Folder className="w-3.5 h-3.5 text-[#85858b] shrink-0" strokeWidth={1.5} />
            )
          ) : (
            <FileCode2
              className={`w-3.5 h-3.5 shrink-0 ${
                policy.blocked ? "text-[#55555c]" : "text-[#85858b]"
              }`}
              strokeWidth={1.5}
            />
          )}

          <span className={`truncate ${policy.blocked ? "line-through opacity-75" : ""}`}>
            {node.name}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {hasPending && (
            <span
              title="Pending AI edit"
              className="w-1.5 h-1.5 rounded-full bg-[#3b82f6]"
            />
          )}

          {policy.blocked && !isExplicitlyBlocked && (
            <span
              title={policy.reason}
              className="text-[10px] font-mono text-[#55555c] px-1 rounded bg-[#0f0f10] border border-white/[0.06]"
            >
              ignored
            </span>
          )}

          <button
            type="button"
            title={
              isExplicitlyBlocked
                ? "Unblock this path for AI"
                : policy.blocked
                ? policy.reason
                : "Block AI from reading this path"
            }
            onClick={(e) => {
              e.stopPropagation();
              onToggleBlock(node.path);
            }}
            className={`p-1 rounded transition-colors duration-150 ${
              isExplicitlyBlocked
                ? "text-[#e5484d] bg-[#e5484d]/10 hover:bg-[#e5484d]/20"
                : "opacity-0 group-hover:opacity-100 text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.08]"
            }`}
          >
            {isExplicitlyBlocked ? (
              <ShieldOff className="w-3 h-3" strokeWidth={1.5} />
            ) : (
              <ShieldCheck className="w-3 h-3" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {isDir && isOpen && node.children?.length > 0 && (
        <div>
          {node.children.map((child) => (
            <TreeRow
              key={child.path}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              onToggleDir={onToggleDir}
              selectedPath={selectedPath}
              onSelectFile={onSelectFile}
              pendingPaths={pendingPaths}
              blockedPaths={blockedPaths}
              ignorePatterns={ignorePatterns}
              onToggleBlock={onToggleBlock}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function FileTreeSidebar({
  workspace,
  selectedPath,
  onSelectFile,
  pendingPaths = new Set(),
  blockedPaths = [],
  ignorePatterns = [],
  onToggleBlock,
  onOpenFolder,
  onRefreshTree,
}) {
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState({});

  const visibleTree = useMemo(
    () => filterTree(workspace?.tree || [], filter.trim()),
    [workspace?.tree, filter]
  );

  const toggleDir = (path) => {
    setExpanded((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  return (
    <div className="bg-[#0c0c0d] flex flex-col h-full overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-white/[0.07] bg-[#0c0c0d] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#ededed] truncate">
            {workspace ? workspace.rootName : "No folder open"}
          </p>
          {workspace && (
            <p className="text-[10px] font-mono text-[#85858b]">
              {workspace.mode === "readwrite" ? "Local read/write" : "Read-only fallback"}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1">
          {workspace && (
            <button
              type="button"
              onClick={onRefreshTree}
              title="Refresh folder tree"
              className="p-1.5 rounded-md text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors duration-150"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenFolder}
            title="Open local folder"
            className="p-1.5 rounded-md text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors duration-150"
          >
            <FolderPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {workspace ? (
        <>
          <div className="p-2 border-b border-white/[0.06]">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[#85858b] absolute left-2.5 top-1/2 -translate-y-1/2"
                strokeWidth={1.5}
              />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter files..."
                className="w-full h-7 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-md pl-8 pr-2.5 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
            {visibleTree.length === 0 ? (
              <p className="text-xs text-[#85858b] text-center py-8">No matching files.</p>
            ) : (
              visibleTree.map((node) => (
                <TreeRow
                  key={node.path}
                  node={node}
                  depth={0}
                  expanded={expanded}
                  onToggleDir={toggleDir}
                  selectedPath={selectedPath}
                  onSelectFile={onSelectFile}
                  pendingPaths={pendingPaths}
                  blockedPaths={blockedPaths}
                  ignorePatterns={ignorePatterns}
                  onToggleBlock={onToggleBlock}
                />
              ))
            )}
          </div>

          <div className="px-3 py-2 border-t border-white/[0.06] bg-[#0f0f10] text-[10px] text-[#85858b]">
            Hover any file or folder and click the shield to block AI access.
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-5 text-center space-y-3">
          <FolderOpen className="w-7 h-7 text-[#55555c]" strokeWidth={1.5} />
          <p className="text-xs text-[#a1a1a6] leading-relaxed">
            Open any local project folder to inspect files, block sensitive paths, and review AI diffs before merging.
          </p>
          <button
            type="button"
            onClick={onOpenFolder}
            className="h-8 px-3.5 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors duration-150"
          >
            Open folder
          </button>
        </div>
      )}
    </div>
  );
}
