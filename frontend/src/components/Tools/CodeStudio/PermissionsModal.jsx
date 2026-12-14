import React, { useState } from "react";
import { X, Shield, ShieldOff, Plus, RotateCcw } from "lucide-react";
import {
  DEFAULT_IGNORE_PATTERNS,
  DEFAULT_PERMISSIONS,
  TOOL_METADATA,
} from "../../../utils/aiPermissions";

const MODES = [
  { id: "ask", label: "Ask" },
  { id: "allow", label: "Allow" },
  { id: "deny", label: "Deny" },
];

export default function PermissionsModal({ open, onClose, policy, onChangePolicy }) {
  const [newPattern, setNewPattern] = useState("");

  if (!open) return null;

  const setToolMode = (toolId, mode) => {
    onChangePolicy({
      ...policy,
      permissions: { ...policy.permissions, [toolId]: mode },
    });
  };

  const handleAddPattern = (e) => {
    e.preventDefault();
    const clean = newPattern.trim();
    if (!clean) return;
    if (!policy.ignorePatterns.includes(clean)) {
      onChangePolicy({
        ...policy,
        ignorePatterns: [...policy.ignorePatterns, clean],
      });
    }
    setNewPattern("");
  };

  const handleRemovePattern = (pat) => {
    onChangePolicy({
      ...policy,
      ignorePatterns: policy.ignorePatterns.filter((p) => p !== pat),
    });
  };

  const handleRemoveBlockedPath = (path) => {
    onChangePolicy({
      ...policy,
      blockedPaths: policy.blockedPaths.filter((p) => p !== path),
    });
  };

  const handleResetDefaults = () => {
    onChangePolicy({
      permissions: { ...DEFAULT_PERMISSIONS },
      blockedPaths: [],
      ignorePatterns: [...DEFAULT_IGNORE_PATTERNS],
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] bg-[#141415] border border-white/[0.1] rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/[0.08] bg-[#19191b] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#a1a1a6]" strokeWidth={1.5} />
            <div>
              <h2 className="text-sm font-medium text-[#ededed]">
                Agent permissions &amp; privacy rules
              </h2>
              <p className="text-[11px] text-[#85858b]">
                Enforced locally in your browser before any path or file content is sent to the AI.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors duration-150"
            aria-label="Close permissions"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Section 1: Per-Tool Permissions */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-medium text-[#85858b]">Action permissions</h3>
            <div className="space-y-2">
              {TOOL_METADATA.map((tool) => {
                const current = policy.permissions[tool.id] || "ask";
                return (
                  <div
                    key={tool.id}
                    className="bg-[#19191b] border border-white/[0.08] rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#ededed]">{tool.label}</p>
                      <p className="text-[11px] text-[#85858b]">{tool.description}</p>
                    </div>
                    <div className="flex bg-[#0f0f10] border border-white/[0.08] rounded-md p-0.5 shrink-0">
                      {MODES.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setToolMode(tool.id, m.id)}
                          className={`h-6 px-2.5 rounded text-[11px] font-medium transition-colors duration-150 ${
                            current === m.id
                              ? m.id === "deny"
                                ? "bg-[#e5484d]/20 text-[#e5484d]"
                                : m.id === "allow"
                                ? "bg-[#4cc38a]/20 text-[#4cc38a]"
                                : "bg-[#232325] text-[#ededed]"
                              : "text-[#85858b] hover:text-[#ededed]"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: Explicitly Blocked Files/Folders */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-medium text-[#85858b] flex items-center gap-1.5">
              <ShieldOff className="w-3.5 h-3.5 text-[#e5484d]" strokeWidth={1.5} />
              Blocked files &amp; folders ({policy.blockedPaths.length})
            </h3>
            {policy.blockedPaths.length === 0 ? (
              <p className="text-xs text-[#55555c]">
                No individual files blocked yet. Hover any file or folder in the explorer and click its shield icon to block it from AI.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {policy.blockedPaths.map((bp) => (
                  <span
                    key={bp}
                    className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-md bg-[#e5484d]/10 border border-[#e5484d]/25 text-[#fecaca]"
                  >
                    {bp}
                    <button
                      type="button"
                      onClick={() => handleRemoveBlockedPath(bp)}
                      className="text-[#e5484d] hover:text-white"
                      aria-label={`Unblock ${bp}`}
                    >
                      <X className="w-3 h-3" strokeWidth={1.5} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Section 3: .aiignore Glob Rules */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-medium text-[#85858b]">
              .aiignore patterns ({policy.ignorePatterns.length})
            </h3>
            <form onSubmit={handleAddPattern} className="flex gap-2">
              <input
                value={newPattern}
                onChange={(e) => setNewPattern(e.target.value)}
                placeholder="Add glob pattern (e.g., config/prod.json, *.sql, secrets/**)"
                className="flex-1 h-8 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs font-mono text-[#ededed] placeholder-[#55555c] focus:outline-none"
              />
              <button
                type="submit"
                className="h-8 px-3 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-[#ededed] inline-flex items-center gap-1 transition-colors duration-150"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                Add rule
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {policy.ignorePatterns.map((pat) => (
                <span
                  key={pat}
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2 py-0.5 rounded bg-[#19191b] border border-white/[0.08] text-[#a1a1a6]"
                >
                  {pat}
                  <button
                    type="button"
                    onClick={() => handleRemovePattern(pat)}
                    className="text-[#55555c] hover:text-[#e5484d]"
                    aria-label={`Remove pattern ${pat}`}
                  >
                    <X className="w-3 h-3" strokeWidth={1.5} />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-white/[0.08] bg-[#19191b] flex items-center justify-between">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0f0f10] hover:bg-[#232325] border border-white/[0.08] text-xs text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
            Reset safe defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors duration-150"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
