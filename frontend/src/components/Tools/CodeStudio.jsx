import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import {
  Code2,
  Bug,
  Copy,
  Check,
  Play,
  FolderOpen,
  Shield,
  ShieldAlert,
  Send,
  Square,
  FileCode2,
  FileDiff,
  CheckCircle2,
  XCircle,
  Terminal,
} from "lucide-react";
import { apiClient, authFetch } from "../../api";
import ToolLayout from "./shared/ToolLayout";
import HistoryDrawer from "./shared/HistoryDrawer";
import { useToolHistory } from "../../hooks/useToolHistory";
import FileTreeSidebar from "./CodeStudio/FileTreeSidebar";
import DiffReviewPanel from "./CodeStudio/DiffReviewPanel";
import PermissionsModal from "./CodeStudio/PermissionsModal";
import {
  checkPathPolicy,
  isPathBlocked,
  loadWorkspacePolicy,
  normalizeRelPath,
  saveWorkspacePolicy,
} from "../../utils/aiPermissions";
import {
  buildFallbackWorkspace,
  deleteWorkspaceFile,
  flattenVisibleFiles,
  listDirectoryEntries,
  pickWorkspaceDirectory,
  readWorkspaceFile,
  refreshWorkspaceTree,
  searchWorkspaceFiles,
  supportsFileSystemAccess,
  writeWorkspaceFile,
} from "../../utils/workspaceFs";

const MAX_AGENT_STEPS = 10;

function detectLanguage(path = "") {
  const ext = String(path).split(".").pop()?.toLowerCase();
  const map = {
    js: "javascript",
    jsx: "jsx",
    ts: "typescript",
    tsx: "tsx",
    py: "python",
    java: "java",
    cpp: "cpp",
    c: "c",
    go: "go",
    rs: "rust",
    json: "json",
    css: "css",
    html: "markup",
    sql: "sql",
    md: "markdown",
    sh: "bash",
    yml: "yaml",
    yaml: "yaml",
  };
  return map[ext] || "javascript";
}

export default function CodeStudio() {
  const [studioTab, setStudioTab] = useState("agent"); // 'agent' | 'snippet'
  const [service, setService] = useState("nemotron");
  const [historyOpen, setHistoryOpen] = useState(false);
  const history = useToolHistory("code");

  // ======================== WORKSPACE AGENT STATE ========================
  const [workspace, setWorkspace] = useState(null);
  const [policy, setPolicy] = useState(() => loadWorkspacePolicy("default"));
  const [permissionsOpen, setPermissionsOpen] = useState(false);

  const [centerTab, setCenterTab] = useState("file"); // 'file' | 'diff'
  const [selectedPath, setSelectedPath] = useState("");
  const [fileViewer, setFileViewer] = useState({ path: "", content: "", error: "", loading: false });

  const [pendingEdits, setPendingEdits] = useState([]);
  const [activeEditId, setActiveEditId] = useState(null);
  const [undoStack, setUndoStack] = useState([]);

  const [taskInput, setTaskInput] = useState("");
  const [running, setRunning] = useState(false);
  const [timeline, setTimeline] = useState([]);
  const [pendingApproval, setPendingApproval] = useState(null);
  const [statusNotice, setStatusNotice] = useState("");

  const policyRef = useRef(policy);
  const abortRef = useRef(false);
  const approvalResolverRef = useRef(null);
  const fallbackInputRef = useRef(null);
  const timelineEndRef = useRef(null);

  useEffect(() => {
    policyRef.current = policy;
    if (workspace?.rootName) {
      saveWorkspacePolicy(workspace.rootName, policy);
    }
  }, [policy, workspace?.rootName]);

  useEffect(() => {
    timelineEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [timeline.length, pendingApproval]);

  const pendingPaths = useMemo(
    () => new Set(pendingEdits.map((e) => e.path)),
    [pendingEdits]
  );

  const blockedCheck = (relPath) =>
    isPathBlocked(relPath, policyRef.current.blockedPaths, policyRef.current.ignorePatterns);

  const handleOpenFolder = async () => {
    setStatusNotice("");
    if (supportsFileSystemAccess()) {
      try {
        const ws = await pickWorkspaceDirectory();
        const loadedPolicy = loadWorkspacePolicy(ws.rootName);
        setWorkspace(ws);
        setPolicy(loadedPolicy);
        policyRef.current = loadedPolicy;
        setSelectedPath("");
        setFileViewer({ path: "", content: "", error: "", loading: false });
        setPendingEdits([]);
        setUndoStack([]);
        setTimeline([]);
        setCenterTab("file");
      } catch (err) {
        if (err?.name !== "AbortError") {
          setStatusNotice(err.message || "Could not open folder.");
        }
      }
    } else {
      fallbackInputRef.current?.click();
    }
  };

  const handleFallbackFolderChange = (e) => {
    const ws = buildFallbackWorkspace(e.target.files);
    if (!ws) return;
    const loadedPolicy = loadWorkspacePolicy(ws.rootName);
    setWorkspace(ws);
    setPolicy(loadedPolicy);
    policyRef.current = loadedPolicy;
    setPendingEdits([]);
    setUndoStack([]);
    setTimeline([]);
    setStatusNotice("Opened in read-only fallback mode. Use Chrome or Edge for direct merge-to-disk.");
  };

  const handleRefreshTree = async () => {
    if (!workspace) return;
    const updated = await refreshWorkspaceTree(workspace);
    setWorkspace(updated);
  };

  const handleSelectFile = async (relPath) => {
    if (!workspace) return;
    setSelectedPath(relPath);
    setCenterTab("file");
    setFileViewer({ path: relPath, content: "", error: "", loading: true });
    const res = await readWorkspaceFile(workspace, relPath);
    if (res.ok) {
      setFileViewer({ path: relPath, content: res.content, error: "", loading: false });
    } else {
      setFileViewer({ path: relPath, content: "", error: res.error, loading: false });
    }
  };

  const handleToggleBlock = (relPath) => {
    const clean = normalizeRelPath(relPath);
    setPolicy((prev) => {
      const exists = prev.blockedPaths.includes(clean);
      const nextBlocked = exists
        ? prev.blockedPaths.filter((p) => p !== clean)
        : [...prev.blockedPaths, clean];
      return { ...prev, blockedPaths: nextBlocked };
    });
  };

  const waitForUserPermission = (request) =>
    new Promise((resolve) => {
      approvalResolverRef.current = resolve;
      setPendingApproval(request);
    });

  const resolvePermission = (decision) => {
    const resolver = approvalResolverRef.current;
    approvalResolverRef.current = null;
    setPendingApproval(null);
    if (resolver) resolver(decision);
  };

  const handleStopAgent = () => {
    abortRef.current = true;
    if (approvalResolverRef.current) {
      resolvePermission("deny");
    }
    setRunning(false);
  };

  const handleRunAgentTask = async (e) => {
    e?.preventDefault();
    const task = taskInput.trim();
    if (!task || running) return;
    if (!workspace) {
      setStatusNotice("Open a local project folder first.");
      return;
    }

    setTaskInput("");
    setStatusNotice("");
    setRunning(true);
    abortRef.current = false;

    setTimeline((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, kind: "user", text: task },
    ]);

    const stepHistory = [];

    try {
      for (let step = 1; step <= MAX_AGENT_STEPS; step++) {
        if (abortRef.current) break;

        const visibleTree = flattenVisibleFiles(workspace.tree, blockedCheck);

        const res = await apiClient.post("/api/code-agent/step", {
          task,
          rootName: workspace.rootName,
          visibleTree,
          history: stepHistory,
          service,
        });

        if (abortRef.current) break;

        const { decision } = res.data;

        if (decision.action === "final" || !decision.tool) {
          setTimeline((prev) => [
            ...prev,
            {
              id: `final-${Date.now()}-${step}`,
              kind: "final",
              thought: decision.thought || "",
              text: decision.answer || "Completed.",
            },
          ]);
          break;
        }

        const tool = decision.tool;
        const args = decision.args || {};
        const targetPath = normalizeRelPath(args.path || "");

        // 1. Hard privacy boundary check (.aiignore + user blocked paths)
        if (targetPath) {
          const pathPolicy = checkPathPolicy(
            targetPath,
            policyRef.current.blockedPaths,
            policyRef.current.ignorePatterns
          );
          if (pathPolicy.blocked) {
            const obs = `BLOCKED BY PRIVACY POLICY: "${targetPath}" cannot be accessed (${pathPolicy.reason}).`;
            stepHistory.push({ tool, args: { path: targetPath }, status: "blocked", observation: obs });
            setTimeline((prev) => [
              ...prev,
              {
                id: `step-${Date.now()}-${step}`,
                kind: "tool",
                tool,
                path: targetPath,
                thought: decision.thought,
                status: "blocked",
                summary: pathPolicy.reason,
              },
            ]);
            continue;
          }
        }

        // 2. Permission Policy check ('allow' | 'ask' | 'deny')
        const permMode = policyRef.current.permissions[tool] || "ask";
        let granted = permMode === "allow";

        if (permMode === "deny") {
          const obs = `DENIED BY POLICY: Tool "${tool}" is disabled in user permissions.`;
          stepHistory.push({ tool, args: { path: targetPath }, status: "denied", observation: obs });
          setTimeline((prev) => [
            ...prev,
            {
              id: `step-${Date.now()}-${step}`,
              kind: "tool",
              tool,
              path: targetPath,
              thought: decision.thought,
              status: "denied",
              summary: `Tool "${tool}" is set to Deny`,
            },
          ]);
          continue;
        }

        if (permMode === "ask") {
          const choice = await waitForUserPermission({
            tool,
            path: targetPath,
            query: args.query,
            reason: decision.reason || decision.thought || `Allow ${tool}?`,
            summary: args.summary || "",
          });

          if (abortRef.current) break;

          if (choice === "allow_once") {
            granted = true;
          } else if (choice === "allow_session") {
            granted = true;
            setPolicy((prev) => ({
              ...prev,
              permissions: { ...prev.permissions, [tool]: "allow" },
            }));
          } else if (choice === "block_path" && targetPath) {
            granted = false;
            handleToggleBlock(targetPath);
            const obs = `BLOCKED BY USER: User permanently blocked "${targetPath}" from AI access.`;
            stepHistory.push({ tool, args: { path: targetPath }, status: "blocked", observation: obs });
            setTimeline((prev) => [
              ...prev,
              {
                id: `step-${Date.now()}-${step}`,
                kind: "tool",
                tool,
                path: targetPath,
                thought: decision.thought,
                status: "blocked",
                summary: `Blocked "${targetPath}" from AI`,
              },
            ]);
            continue;
          } else {
            granted = false;
            const obs = `DENIED BY USER: User declined permission for ${tool}(${targetPath || args.query || ""}).`;
            stepHistory.push({ tool, args: { path: targetPath }, status: "denied", observation: obs });
            setTimeline((prev) => [
              ...prev,
              {
                id: `step-${Date.now()}-${step}`,
                kind: "tool",
                tool,
                path: targetPath,
                thought: decision.thought,
                status: "denied",
                summary: "Permission denied by user",
              },
            ]);
            continue;
          }
        }

        if (!granted) continue;

        // 3. Execute approved tool locally in browser
        let observation = "";
        let summary = "";

        if (tool === "list_dir") {
          const dirRes = await listDirectoryEntries(workspace, targetPath, blockedCheck);
          if (dirRes.ok) {
            observation = dirRes.entries.length
              ? dirRes.entries.join("\n")
              : "(empty directory)";
            summary = `Listed ${dirRes.entries.length} entries in ${targetPath || "/"}`;
          } else {
            observation = dirRes.error;
            summary = dirRes.error;
          }
        } else if (tool === "search_files") {
          const searchRes = await searchWorkspaceFiles(workspace, args.query, blockedCheck, {
            subPath: targetPath,
          });
          if (searchRes.ok) {
            observation = searchRes.matches.length
              ? searchRes.matches.map((m) => `${m.path}:${m.line}: ${m.text}`).join("\n")
              : `No matches found for "${args.query}".`;
            summary = `Found ${searchRes.matches.length} matches for "${args.query}"`;
          } else {
            observation = searchRes.error;
            summary = searchRes.error;
          }
        } else if (tool === "read_file") {
          const readRes = await readWorkspaceFile(workspace, targetPath, {
            startLine: args.startLine,
            endLine: args.endLine,
          });
          if (readRes.ok) {
            observation = readRes.numberedSlice || readRes.content;
            summary = `Read ${targetPath} (${readRes.totalLines} lines)`;
          } else {
            observation = readRes.error;
            summary = readRes.error;
          }
        } else if (tool === "propose_edit") {
          const existing = await readWorkspaceFile(workspace, targetPath);
          const editItem = {
            id: `edit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: "edit",
            path: targetPath,
            oldContent: existing.ok ? existing.content : "",
            newContent: String(args.newContent ?? ""),
            summary: args.summary || `Proposed edit to ${targetPath}`,
          };
          setPendingEdits((prev) => [...prev.filter((e) => e.path !== targetPath), editItem]);
          setActiveEditId(editItem.id);
          setCenterTab("diff");
          observation = `Staged edit for "${targetPath}" in user's Diff Review queue (awaiting user merge).`;
          summary = `Staged edit for ${targetPath} in Diff Review`;
        } else if (tool === "create_file") {
          const editItem = {
            id: `create-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: "create",
            path: targetPath,
            oldContent: "",
            newContent: String(args.content ?? ""),
            summary: args.summary || `Create ${targetPath}`,
          };
          setPendingEdits((prev) => [...prev.filter((e) => e.path !== targetPath), editItem]);
          setActiveEditId(editItem.id);
          setCenterTab("diff");
          observation = `Staged new file "${targetPath}" in user's Diff Review queue.`;
          summary = `Staged new file ${targetPath}`;
        } else if (tool === "delete_file") {
          const existing = await readWorkspaceFile(workspace, targetPath);
          const editItem = {
            id: `delete-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind: "delete",
            path: targetPath,
            oldContent: existing.ok ? existing.content : "",
            newContent: "",
            summary: args.summary || `Delete ${targetPath}`,
          };
          setPendingEdits((prev) => [...prev.filter((e) => e.path !== targetPath), editItem]);
          setActiveEditId(editItem.id);
          setCenterTab("diff");
          observation = `Staged deletion of "${targetPath}" in user's Diff Review queue.`;
          summary = `Staged deletion of ${targetPath}`;
        } else {
          observation = `Unknown tool: ${tool}`;
          summary = observation;
        }

        stepHistory.push({
          tool,
          args: tool === "propose_edit" || tool === "create_file" ? { path: targetPath } : args,
          status: "approved",
          observation,
        });

        setTimeline((prev) => [
          ...prev,
          {
            id: `step-${Date.now()}-${step}`,
            kind: "tool",
            tool,
            path: targetPath || args.query || "",
            thought: decision.thought,
            status: "approved",
            summary,
          },
        ]);
      }
    } catch (err) {
      setTimeline((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          kind: "error",
          text: err.response?.data?.error || err.message || "Agent step failed.",
        },
      ]);
    } finally {
      setRunning(false);
    }
  };

  // ======================== DIFF MERGE & ROLLBACK ========================
  const handleUpdateProposedContent = (editId, nextContent) => {
    setPendingEdits((prev) =>
      prev.map((ed) => (ed.id === editId ? { ...ed, newContent: nextContent } : ed))
    );
  };

  const handleApproveMerge = async (editId) => {
    const target = pendingEdits.find((e) => e.id === editId);
    if (!target || !workspace) return;
    try {
      if (target.kind === "delete") {
        await deleteWorkspaceFile(workspace, target.path);
      } else {
        await writeWorkspaceFile(workspace, target.path, target.newContent);
      }
      setUndoStack((prev) => [
        ...prev,
        {
          path: target.path,
          kind: target.kind,
          previousContent: target.oldContent,
        },
      ]);
      setPendingEdits((prev) => prev.filter((e) => e.id !== editId));
      setStatusNotice(`Merged changes into ${target.path}.`);
      const updatedWs = await refreshWorkspaceTree(workspace);
      setWorkspace(updatedWs);
      if (selectedPath === target.path && target.kind !== "delete") {
        setFileViewer({ path: target.path, content: target.newContent, error: "", loading: false });
      }
    } catch (err) {
      setStatusNotice(err.message || "Failed to write file to disk.");
    }
  };

  const handleMergeAll = async () => {
    for (const ed of [...pendingEdits]) {
      await handleApproveMerge(ed.id);
    }
  };

  const handleRejectEdit = (editId) => {
    setPendingEdits((prev) => prev.filter((e) => e.id !== editId));
  };

  const handleUndoLastMerge = async () => {
    if (!undoStack.length || !workspace) return;
    const last = undoStack[undoStack.length - 1];
    try {
      if (last.kind === "create") {
        await deleteWorkspaceFile(workspace, last.path);
      } else {
        await writeWorkspaceFile(workspace, last.path, last.previousContent || "");
      }
      setUndoStack((prev) => prev.slice(0, -1));
      setStatusNotice(`Restored ${last.path} to its pre-merge snapshot.`);
      const updatedWs = await refreshWorkspaceTree(workspace);
      setWorkspace(updatedWs);
      if (selectedPath === last.path) {
        handleSelectFile(last.path);
      }
    } catch (err) {
      setStatusNotice(err.message || "Rollback failed.");
    }
  };

  // ======================== QUICK SNIPPET MODE (LEGACY) ========================
  const [snippetMode, setSnippetMode] = useState("generate");
  const [snippetInput, setSnippetInput] = useState("");
  const [snippetOutput, setSnippetOutput] = useState("");
  const [snippetMeta, setSnippetMeta] = useState(null);
  const [snippetLoading, setSnippetLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleRunSnippet = async () => {
    if (!snippetInput.trim() || snippetLoading) return;
    setSnippetLoading(true);
    setSnippetOutput("");
    setSnippetMeta(null);
    try {
      const endpoint = snippetMode === "generate" ? "/api/codegen" : "/api/debug";
      const body =
        snippetMode === "generate"
          ? { prompt: snippetInput.trim(), service }
          : { code: snippetInput.trim(), service };
      const res = await authFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      const outText = (data.output || "").trim();
      setSnippetOutput(outText);
      setSnippetMeta(data.meta || null);
      history.saveEntry({
        type: "code",
        title: `${snippetMode === "generate" ? "Generate" : "Debug"}: ${snippetInput.trim().slice(0, 90)}`,
        input: { mode: snippetMode, input: snippetInput.trim() },
        output: { output: outText, meta: data.meta || null },
        provider: data.meta?.actualProvider || data.source || service,
      });
    } catch (err) {
      setSnippetOutput(`// Error: ${err.message}`);
    } finally {
      setSnippetLoading(false);
    }
  };

  const handleCopySnippet = () => {
    if (!snippetOutput) return;
    navigator.clipboard.writeText(snippetOutput).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleRestoreHistory = (item) => {
    setStudioTab("snippet");
    setSnippetMode(item.input_payload?.mode || "generate");
    setSnippetInput(item.input_payload?.input || "");
    setSnippetOutput(item.output_payload?.output || "");
    setSnippetMeta(item.output_payload?.meta || null);
  };

  const totalBlockedRules = policy.blockedPaths.length + policy.ignorePatterns.length;

  const topTab = studioTab === "snippet" ? "snippet" : centerTab === "diff" ? "diff" : "workspace";

  const handleTopTabChange = (id) => {
    if (id === "snippet") {
      setStudioTab("snippet");
    } else if (id === "diff") {
      setStudioTab("agent");
      setCenterTab("diff");
    } else {
      setStudioTab("agent");
      setCenterTab("file");
    }
  };

  return (
    <ToolLayout
      title="Code Studio"
      fullBleed
      tabs={[
        { id: "workspace", label: "Workspace" },
        { id: "diff", label: "Diff review", count: pendingEdits.length },
        { id: "snippet", label: "Quick snippet" },
      ]}
      activeTab={topTab}
      onTabChange={handleTopTabChange}
      onOpenHistory={() => setHistoryOpen(true)}
      historyCount={history.items.length}
      rightActions={
        <div className="flex items-center gap-2 flex-wrap">
          {studioTab === "agent" && (
            <>
              <button
                type="button"
                onClick={handleOpenFolder}
                className="h-7 px-2.5 rounded-md bg-[#ededed] hover:bg-white text-[#0c0c0d] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors duration-150"
              >
                <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
                {workspace ? workspace.rootName : "Open folder"}
              </button>

              <button
                type="button"
                onClick={() => setPermissionsOpen(true)}
                className="h-7 px-2.5 rounded-md bg-transparent hover:bg-white/[0.06] border border-white/[0.08] text-[12px] font-medium text-[#a1a1a6] hover:text-[#ededed] inline-flex items-center gap-1.5 tabular-nums transition-colors duration-150"
              >
                <Shield className="w-3.5 h-3.5" strokeWidth={1.5} />
                Permissions ({totalBlockedRules})
              </button>
            </>
          )}

          <select
            value={service}
            onChange={(e) => setService(e.target.value)}
            className="h-7 bg-[#121214] border border-white/[0.08] hover:border-white/[0.14] rounded-md px-2.5 text-[12px] text-[#ededed] focus:outline-none focus:border-[#3b82f6]"
          >
            <option value="gemini">Gemini 2.0</option>
            <option value="openrouter">Meta Muse Ember (Free)</option>
            <option value="nemotron">NVIDIA Nemotron 3.5 (Free)</option>
            <option value="gemma4">Google Gemma 4 26B (Free)</option>
            <option value="ollama">Ollama (Local)</option>
          </select>
        </div>
      }
    >
      <input
        ref={fallbackInputRef}
        type="file"
        webkitdirectory=""
        directory=""
        multiple
        className="hidden"
        onChange={handleFallbackFolderChange}
      />

      {statusNotice && (
        <div className="bg-[#121214] border-b border-white/[0.07] px-4 py-2 text-xs text-[#ededed] flex items-center justify-between gap-3 shrink-0">
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice("")}
            className="text-[#85858b] hover:text-[#ededed] text-[11px]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ==================== TAB 1: FULL-BLEED 3-PANE HAIRLINE IDE ==================== */}
      {studioTab === "agent" && (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT PANE: FILE TREE */}
          <div className="w-full lg:w-60 shrink-0 h-56 lg:h-full border-b lg:border-b-0 lg:border-r border-white/[0.07] overflow-hidden">
            <FileTreeSidebar
              workspace={workspace}
              selectedPath={selectedPath}
              onSelectFile={handleSelectFile}
              pendingPaths={pendingPaths}
              blockedPaths={policy.blockedPaths}
              ignorePatterns={policy.ignorePatterns}
              onToggleBlock={handleToggleBlock}
              onOpenFolder={handleOpenFolder}
              onRefreshTree={handleRefreshTree}
            />
          </div>

          {/* CENTER PANE: FILE VIEWER OR DIFF REVIEW */}
          <div className="flex-1 min-w-0 min-h-0 border-b lg:border-b-0 lg:border-r border-white/[0.07] overflow-hidden flex flex-col">
            {centerTab === "diff" ? (
              <DiffReviewPanel
                pendingEdits={pendingEdits}
                activeEditId={activeEditId}
                onSelectEdit={setActiveEditId}
                onUpdateProposedContent={handleUpdateProposedContent}
                onApproveMerge={handleApproveMerge}
                onRejectEdit={handleRejectEdit}
                onMergeAll={handleMergeAll}
                undoStack={undoStack}
                onUndoLastMerge={handleUndoLastMerge}
                readOnly={workspace?.mode !== "readwrite"}
              />
            ) : (
              <div className="bg-[#0c0c0d] flex flex-col h-full overflow-hidden">
                <div className="px-4 py-2.5 border-b border-white/[0.07] bg-[#0c0c0d] flex items-center justify-between gap-2 shrink-0">
                  <span className="text-xs font-mono text-[#ededed] truncate">
                    {fileViewer.path || "Select a file from the explorer"}
                  </span>
                  {fileViewer.path && (
                    <span className="text-[10px] font-mono text-[#6e6e73] shrink-0">
                      {checkPathPolicy(fileViewer.path, policy.blockedPaths, policy.ignorePatterns)
                        .blocked
                        ? "Blocked from AI"
                        : "AI readable (on approval)"}
                    </span>
                  )}
                </div>

                <div className="flex-1 overflow-auto bg-[#0c0c0d]">
                  {fileViewer.loading ? (
                    <p className="text-xs text-[#6e6e73] p-6">Reading file...</p>
                  ) : fileViewer.error ? (
                    <p className="text-xs text-[#e5484d] p-6 font-mono">{fileViewer.error}</p>
                  ) : fileViewer.path ? (
                    <SyntaxHighlighter
                      language={detectLanguage(fileViewer.path)}
                      style={vscDarkPlus}
                      showLineNumbers
                      customStyle={{
                        margin: 0,
                        background: "transparent",
                        fontSize: "12px",
                        padding: "14px",
                      }}
                    >
                      {fileViewer.content}
                    </SyntaxHighlighter>
                  ) : (
                    <div className="h-full flex items-center justify-center p-8 text-center text-xs text-[#6e6e73]">
                      Click any file in the left explorer to inspect its contents.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT PANE: PERMISSION-GATED CODING AGENT TIMELINE */}
          <div className="w-full lg:w-[360px] shrink-0 bg-[#0c0c0d] flex flex-col h-80 lg:h-full overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/[0.07] flex items-center justify-between shrink-0">
              <span className="text-xs font-medium text-[#ededed]">Coding agent</span>
              <span className="text-[11px] font-mono text-[#6e6e73]">
                {running ? "Running" : pendingApproval ? "Awaiting approval" : "Idle"}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {timeline.length === 0 && !pendingApproval && (
                <div className="text-xs text-[#85858b] space-y-2 py-8 px-2">
                  <p className="text-[#ededed] font-medium">How the local agent works</p>
                  <p className="leading-relaxed">
                    1. Open a local folder and block any private files using the shield icon.
                  </p>
                  <p className="leading-relaxed">
                    2. Describe a bug to fix or feature to add. Each file read or edit pauses here for your approval.
                  </p>
                  <p className="leading-relaxed">
                    3. Review proposed changes in Diff Review before merging to disk.
                  </p>
                </div>
              )}

              {timeline.map((item) => {
                if (item.kind === "user") {
                  return (
                    <div
                      key={item.id}
                      className="bg-[#232325] border border-white/[0.1] rounded-lg px-3 py-2.5 text-xs text-[#ededed]"
                    >
                      {item.text}
                    </div>
                  );
                }
                if (item.kind === "tool") {
                  return (
                    <div
                      key={item.id}
                      className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-[#ededed]">
                          {item.tool}
                          {item.path ? `(${item.path})` : ""}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded inline-flex items-center gap-1 ${
                            item.status === "approved"
                              ? "bg-[#4cc38a]/10 text-[#4cc38a]"
                              : "bg-[#e5484d]/10 text-[#e5484d]"
                          }`}
                        >
                          {item.status === "approved" ? (
                            <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} />
                          ) : (
                            <XCircle className="w-3 h-3" strokeWidth={1.5} />
                          )}
                          {item.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#85858b]">{item.summary}</p>
                    </div>
                  );
                }
                if (item.kind === "error") {
                  return (
                    <div
                      key={item.id}
                      className="bg-[#0f0f10] border border-[#e5484d]/30 rounded-lg p-3 text-xs text-[#e5484d]"
                    >
                      {item.text}
                    </div>
                  );
                }
                return (
                  <div
                    key={item.id}
                    className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-3.5 text-xs text-[#ededed] prose prose-invert prose-xs max-w-none leading-relaxed"
                  >
                    <ReactMarkdown>{item.text}</ReactMarkdown>
                  </div>
                );
              })}

              {/* INLINE STEP-BY-STEP PERMISSION CARD */}
              {pendingApproval && (
                <div className="bg-[#141415] border border-[#3b82f6]/50 rounded-xl p-3.5 space-y-3">
                  <div className="flex items-start gap-2">
                    <ShieldAlert
                      className="w-4 h-4 text-[#3b82f6] shrink-0 mt-0.5"
                      strokeWidth={1.5}
                    />
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-medium text-[#ededed]">
                        Permission requested:{" "}
                        <span className="font-mono text-[#93c5fd]">{pendingApproval.tool}</span>
                      </p>
                      {(pendingApproval.path || pendingApproval.query) && (
                        <p className="text-[11px] font-mono text-[#a1a1a6] break-all">
                          Target: {pendingApproval.path || pendingApproval.query}
                        </p>
                      )}
                      <p className="text-[11px] text-[#85858b] leading-relaxed">
                        {pendingApproval.reason}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => resolvePermission("allow_once")}
                      className="h-7 px-2.5 rounded-md bg-[#ededed] hover:bg-white text-[#141415] text-[11px] font-medium transition-colors duration-150"
                    >
                      Allow once
                    </button>
                    <button
                      type="button"
                      onClick={() => resolvePermission("allow_session")}
                      className="h-7 px-2.5 rounded-md bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[#ededed] text-[11px] font-medium transition-colors duration-150"
                    >
                      Allow for session
                    </button>
                    <button
                      type="button"
                      onClick={() => resolvePermission("deny")}
                      className="h-7 px-2.5 rounded-md bg-[#0f0f10] hover:bg-[#e5484d]/15 border border-white/[0.08] text-[#a1a1a6] hover:text-[#e5484d] text-[11px] font-medium transition-colors duration-150"
                    >
                      Deny
                    </button>
                    {pendingApproval.path && (
                      <button
                        type="button"
                        onClick={() => resolvePermission("block_path")}
                        className="h-7 px-2.5 rounded-md bg-[#e5484d]/10 hover:bg-[#e5484d]/20 border border-[#e5484d]/25 text-[#fecaca] text-[11px] font-medium transition-colors duration-150"
                      >
                        Block path
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div ref={timelineEndRef} />
            </div>

            <form
              onSubmit={handleRunAgentTask}
              className="p-3 border-t border-white/[0.08] bg-[#0f0f10] flex gap-2"
            >
              <input
                value={taskInput}
                onChange={(e) => setTaskInput(e.target.value)}
                disabled={running}
                placeholder={
                  workspace
                    ? "Ask the agent to find bugs, refactor, or add a feature..."
                    : "Open a folder first..."
                }
                className="flex-1 h-9 bg-[#19191b] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none disabled:opacity-50"
              />
              {running ? (
                <button
                  type="button"
                  onClick={handleStopAgent}
                  className="h-9 px-3 rounded-lg bg-[#e5484d]/15 hover:bg-[#e5484d]/25 border border-[#e5484d]/30 text-[#e5484d] inline-flex items-center justify-center transition-colors duration-150"
                  aria-label="Stop agent"
                >
                  <Square className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!taskInput.trim() || !workspace}
                  className="h-9 px-3 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-40 text-[#141415] inline-flex items-center justify-center transition-colors duration-150"
                  aria-label="Run agent task"
                >
                  <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              )}
            </form>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: QUICK SNIPPET (LEGACY GENERATE / DEBUG) ==================== */}
      {studioTab === "snippet" && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="px-5 py-2.5 border-b border-white/[0.07] flex items-center gap-2 shrink-0">
            <div className="inline-flex bg-[#121214] border border-white/[0.08] rounded-md p-0.5">
              <button
                type="button"
                onClick={() => setSnippetMode("generate")}
                className={`h-6 px-2.5 rounded text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 ${
                  snippetMode === "generate"
                    ? "bg-[#232325] text-[#ededed]"
                    : "text-[#85858b] hover:text-[#ededed]"
                }`}
              >
                <Code2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                Generate
              </button>
              <button
                type="button"
                onClick={() => setSnippetMode("debug")}
                className={`h-6 px-2.5 rounded text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150 ${
                  snippetMode === "debug"
                    ? "bg-[#232325] text-[#ededed]"
                    : "text-[#85858b] hover:text-[#ededed]"
                }`}
              >
                <Bug className="w-3.5 h-3.5" strokeWidth={1.5} />
                Debug
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.07] overflow-hidden">
            <div className="p-5 flex flex-col gap-3 overflow-hidden">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-medium text-[#85858b]">
                  {snippetMode === "generate" ? "Specification" : "Source code"}
                </h2>
                <span className="font-mono text-[11px] text-[#6e6e73] tabular-nums">
                  {snippetInput.length} chars
                </span>
              </div>

              <textarea
                value={snippetInput}
                onChange={(e) => setSnippetInput(e.target.value)}
                placeholder={
                  snippetMode === "generate"
                    ? "Describe the function, data structure, or module..."
                    : "Paste code to review..."
                }
                className="flex-1 w-full bg-[#121214] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-4 text-xs font-mono text-[#ededed] placeholder-[#6e6e73] focus:outline-none resize-none leading-relaxed"
              />

              <button
                type="button"
                onClick={handleRunSnippet}
                disabled={snippetLoading || !snippetInput.trim()}
                className="h-9 w-full rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-40 text-[#0c0c0d] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 shrink-0"
              >
                <Play className="w-3.5 h-3.5" strokeWidth={1.5} />
                {snippetLoading
                  ? snippetMode === "generate"
                    ? "Generating..."
                    : "Analyzing..."
                  : snippetMode === "generate"
                  ? "Generate code"
                  : "Run review"}
              </button>
            </div>

            <div className="p-5 flex flex-col gap-3 overflow-hidden">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-medium text-[#85858b]">
                  {snippetMode === "generate" ? "Output" : "Diagnostics"}
                </h2>
                <button
                  type="button"
                  onClick={handleCopySnippet}
                  disabled={!snippetOutput}
                  className="h-7 px-2.5 inline-flex items-center gap-1.5 text-xs rounded-md bg-transparent hover:bg-white/[0.06] border border-white/[0.08] text-[#ededed] disabled:opacity-40 transition-colors duration-150"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                  )}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>

              <div className="flex-1 bg-[#121214] border border-white/[0.07] rounded-lg overflow-auto">
                {snippetOutput ? (
                  snippetMode === "generate" ? (
                    <SyntaxHighlighter
                      language="javascript"
                      style={vscDarkPlus}
                      customStyle={{
                        margin: 0,
                        background: "transparent",
                        fontSize: "12px",
                        padding: "14px",
                      }}
                    >
                      {snippetOutput}
                    </SyntaxHighlighter>
                  ) : (
                    <pre className="p-4 text-xs text-[#ededed] whitespace-pre-wrap font-mono leading-relaxed">
                      {snippetOutput}
                    </pre>
                  )
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-[#6e6e73] p-6">
                    Output appears here.
                  </div>
                )}
              </div>

              {snippetMeta && (
                <div className="font-mono text-[11px] text-[#6e6e73] tabular-nums flex flex-wrap gap-4">
                  <span>Provider {snippetMeta.actualProvider}</span>
                  <span>Latency {snippetMeta.latencyMs}ms</span>
                  {snippetMeta.fallbackUsed && <span className="text-[#ededed]">Failover</span>}
                  {snippetMeta.cacheHit && <span className="text-[#4cc38a]">Cache hit</span>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <PermissionsModal
        open={permissionsOpen}
        onClose={() => setPermissionsOpen(false)}
        policy={policy}
        onChangePolicy={setPolicy}
      />

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Code history"
        items={history.items}
        loading={history.loading}
        onSearch={(q) => history.fetchHistory(q)}
        onSelect={handleRestoreHistory}
        onDelete={history.deleteEntry}
        onClearAll={history.clearAll}
      />
    </ToolLayout>
  );
}
