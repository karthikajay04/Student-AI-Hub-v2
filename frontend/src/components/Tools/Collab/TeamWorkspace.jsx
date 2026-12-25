import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import {
  Hash,
  Kanban,
  FileText,
  Users,
  Plus,
  Send,
  Download,
  Trash2,
  CheckCircle2,
  XCircle,
  Flame,
  Github,
  Trophy,
  Save,
  Bot,
  ListChecks,
} from "lucide-react";
import { io } from "socket.io-client";
import { apiClient, API_BASE_URL } from "../../../api";
import { useAuth } from "../../../store/auth";
import ToolLayout from "../shared/ToolLayout";
import { downloadMarkdown } from "../../../utils/exportReport";

const ROLES = ["Owner", "Tech Lead", "Frontend", "Backend", "AI/ML", "Designer", "Member"];
const KANBAN_COLS = [
  { id: "todo", label: "To do", accent: "border-t-[#74716c]" },
  { id: "in_progress", label: "In progress", accent: "border-t-[#ff7a2f]" },
  { id: "review", label: "Review", accent: "border-t-[#d97706]" },
  { id: "done", label: "Done", accent: "border-t-[#16a34a]" },
];

export default function TeamWorkspace() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const token = useAuth((s) => s.token);

  const [tab, setTab] = useState("channels");
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [service, setService] = useState("nemotron");

  // Realtime Socket.IO state
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const socketRef = useRef(null);
  const activeChannelRef = useRef(null);
  const typingTimerRef = useRef(null);

  const [activeChannelId, setActiveChannelId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [msgInput, setMsgInput] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const [newChannelName, setNewChannelName] = useState("");
  const chatEndRef = useRef(null);

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState("medium");
  const [newTaskAssignee, setNewTaskAssignee] = useState("");
  const [planningSprint, setPlanningSprint] = useState(false);

  const [activeDocId, setActiveDocId] = useState(null);
  const [docTitle, setDocTitle] = useState("");
  const [docContent, setDocContent] = useState("");
  const [docDirty, setDocDirty] = useState(false);
  const [docPreview, setDocPreview] = useState(false);
  const [savingDoc, setSavingDoc] = useState(false);
  const [generatingKit, setGeneratingKit] = useState(false);

  useEffect(() => {
    activeChannelRef.current = activeChannelId;
    setTypingUsers([]);
  }, [activeChannelId]);

  const loadWorkspace = async () => {
    try {
      const res = await apiClient.get(`/api/collab/projects/${projectId}/workspace`);
      setWorkspace(res.data);
      if (!activeChannelId && res.data.channels?.length) {
        setActiveChannelId(res.data.channels[0].id);
      }
      if (!activeDocId && res.data.docs?.length) {
        const first = res.data.docs[0];
        setActiveDocId(first.id);
        setDocTitle(first.title);
        setDocContent(first.content || "");
      }
    } catch (err) {
      setError(err.response?.data?.error || "Unable to open this team workspace.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, [projectId]);

  // Connect JWT-authenticated Socket.IO room for live chat, presence, typing & Kanban sync
  useEffect(() => {
    if (!projectId || !token) return;
    const socket = io(API_BASE_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setSocketConnected(true);
      socket.emit("project:join", { projectId }, (ack) => {
        if (ack?.ok && Array.isArray(ack.online)) {
          setOnlineUsers(ack.online);
        }
      });
    });

    socket.on("disconnect", () => {
      setSocketConnected(false);
    });

    socket.on("presence:update", ({ online }) => {
      if (Array.isArray(online)) setOnlineUsers(online);
    });

    socket.on("typing:update", ({ channelId, userId, userName, typing }) => {
      if (String(channelId) !== String(activeChannelRef.current)) return;
      setTypingUsers((prev) => {
        const filtered = prev.filter((u) => String(u.userId) !== String(userId));
        return typing ? [...filtered, { userId, userName }] : filtered;
      });
    });

    socket.on("channel:message", ({ channelId, message }) => {
      if (String(channelId) !== String(activeChannelRef.current) || !message) return;
      setMessages((prev) =>
        prev.some((m) => m.id === message.id) ? prev : [...prev, message]
      );
    });

    socket.on("kanban:update", ({ action, task, taskId, tasks }) => {
      setWorkspace((prev) => {
        if (!prev) return prev;
        if (action === "create" && task) {
          if (prev.tasks.some((t) => t.id === task.id)) return prev;
          return { ...prev, tasks: [task, ...prev.tasks] };
        }
        if (action === "update" && task) {
          return {
            ...prev,
            tasks: prev.tasks.map((t) => (String(t.id) === String(task.id) ? task : t)),
          };
        }
        if (action === "delete" && taskId) {
          return {
            ...prev,
            tasks: prev.tasks.filter((t) => String(t.id) !== String(taskId)),
          };
        }
        if (action === "bulk" && Array.isArray(tasks)) {
          const existingIds = new Set(prev.tasks.map((t) => t.id));
          const merged = [...tasks.filter((t) => !existingIds.has(t.id)), ...prev.tasks];
          return { ...prev, tasks: merged };
        }
        return prev;
      });
    });

    return () => {
      socket.emit("project:leave", { projectId });
      socket.disconnect();
      socketRef.current = null;
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, [projectId, token]);

  useEffect(() => {
    if (!activeChannelId) return;
    let cancelled = false;
    apiClient
      .get(`/api/collab/projects/${projectId}/channels/${activeChannelId}/messages`)
      .then((res) => {
        if (!cancelled) setMessages(res.data.messages || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectId, activeChannelId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSendMessage = async (e, overrideText) => {
    e?.preventDefault();
    const content = (overrideText ?? msgInput).trim();
    if (!content || !activeChannelId || sendingMsg) return;
    setSendingMsg(true);
    if (!overrideText) setMsgInput("");
    try {
      const res = await apiClient.post(
        `/api/collab/projects/${projectId}/channels/${activeChannelId}/messages`,
        { content, service }
      );
      setMessages((prev) => {
        const next = [...prev];
        if (res.data.message && !next.some((m) => m.id === res.data.message.id)) {
          next.push(res.data.message);
        }
        if (res.data.aiMessage && !next.some((m) => m.id === res.data.aiMessage.id)) {
          next.push(res.data.aiMessage);
        }
        return next;
      });
    } catch (err) {
      setError(err.response?.data?.error || "Failed to send message.");
    } finally {
      setSendingMsg(false);
    }
  };

  const handleCreateChannel = async (e) => {
    e.preventDefault();
    if (!newChannelName.trim()) return;
    try {
      const res = await apiClient.post(`/api/collab/projects/${projectId}/channels`, {
        name: newChannelName.trim(),
      });
      setNewChannelName("");
      await loadWorkspace();
      setActiveChannelId(res.data.channel.id);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create channel.");
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    try {
      await apiClient.post(`/api/collab/projects/${projectId}/tasks`, {
        title: newTaskTitle.trim(),
        priority: newTaskPriority,
        assigneeId: newTaskAssignee || null,
      });
      setNewTaskTitle("");
      await loadWorkspace();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create task.");
    }
  };

  const handleMoveTask = async (taskId, nextStatus) => {
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)),
          }
        : prev
    );
    try {
      await apiClient.put(`/api/collab/projects/${projectId}/tasks/${taskId}`, {
        status: nextStatus,
      });
    } catch {
      await loadWorkspace();
    }
  };

  const handleDeleteTask = async (taskId) => {
    setWorkspace((prev) =>
      prev ? { ...prev, tasks: prev.tasks.filter((t) => t.id !== taskId) } : prev
    );
    try {
      await apiClient.delete(`/api/collab/projects/${projectId}/tasks/${taskId}`);
    } catch {
      await loadWorkspace();
    }
  };

  const handleAutoPlanSprint = async () => {
    setPlanningSprint(true);
    setError("");
    try {
      await apiClient.post(`/api/collab/projects/${projectId}/tasks/ai-plan`, { service });
      await loadWorkspace();
    } catch (err) {
      setError(err.response?.data?.error || "AI Sprint Planner failed. Check your API key in Profile.");
    } finally {
      setPlanningSprint(false);
    }
  };

  const handleSelectDoc = (doc) => {
    setActiveDocId(doc.id);
    setDocTitle(doc.title);
    setDocContent(doc.content || "");
    setDocDirty(false);
  };

  const handleCreateDoc = async () => {
    const res = await apiClient.post(`/api/collab/projects/${projectId}/docs`, {
      title: "Untitled Spec",
      icon: "",
      content: "# New Team Document\n\nStart collaborating here...",
    });
    await loadWorkspace();
    handleSelectDoc(res.data.doc);
  };

  const handleDeleteDoc = async (docId) => {
    try {
      await apiClient.delete(`/api/collab/projects/${projectId}/docs/${docId}`);
      const remaining = (workspace?.docs || []).filter((d) => d.id !== docId);
      setWorkspace((prev) => (prev ? { ...prev, docs: remaining } : prev));
      if (activeDocId === docId) {
        if (remaining[0]) handleSelectDoc(remaining[0]);
        else {
          setActiveDocId(null);
          setDocTitle("");
          setDocContent("");
          setDocDirty(false);
        }
      }
    } catch (err) {
      setError(err.response?.data?.error || "Failed to delete document.");
    }
  };

  const handleSaveDoc = async () => {
    if (!activeDocId) return;
    setSavingDoc(true);
    try {
      await apiClient.put(`/api/collab/projects/${projectId}/docs/${activeDocId}`, {
        title: docTitle,
        content: docContent,
      });
      setDocDirty(false);
      await loadWorkspace();
    } finally {
      setSavingDoc(false);
    }
  };

  const handleGenerateHackathonKit = async () => {
    setGeneratingKit(true);
    setError("");
    try {
      const res = await apiClient.post(`/api/collab/projects/${projectId}/docs/hackathon-kit`, {
        service,
      });
      await loadWorkspace();
      handleSelectDoc(res.data.doc);
      setDocPreview(true);
    } catch (err) {
      setError(
        err.response?.data?.error || "Hackathon kit generation failed. Check your API key in Profile."
      );
    } finally {
      setGeneratingKit(false);
    }
  };

  const handleReviewRequest = async (requestId, decision, assignedRole) => {
    try {
      await apiClient.post(
        `/api/collab/projects/${projectId}/requests/${requestId}/review`,
        { decision, assignedRole }
      );
      await loadWorkspace();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to review request.");
    }
  };

  const handleRoleChange = async (memberUserId, role) => {
    try {
      await apiClient.put(
        `/api/collab/projects/${projectId}/members/${memberUserId}/role`,
        { role }
      );
      await loadWorkspace();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to update role.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f7f3] text-[#74716c] flex items-center justify-center text-sm">
        Loading workspace...
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="min-h-screen bg-[#f8f7f3] text-[#171717] pt-32 px-6 text-center space-y-4">
        <p className="text-[#dc2626] text-sm">{error || "Workspace not found."}</p>
        <button
          onClick={() => navigate("/tools/collab")}
          className="h-9 px-4 rounded-full bg-[#171717] hover:bg-[#ff7a2f] text-white text-xs font-medium transition-colors"
        >
          Back to TeamSpace
        </button>
      </div>
    );
  }

  const pendingReqs = (workspace.requests || []).filter((r) => r.status === "pending");

  return (
    <ToolLayout
      title={workspace.project.title}
      theme="paper"
      tabs={[
        { id: "channels", label: "Channels" },
        { id: "kanban", label: "Kanban", count: workspace.tasks.length },
        { id: "docs", label: "Docs", count: workspace.docs.length },
        { id: "team", label: "Team", count: pendingReqs.length || workspace.members.length },
      ]}
      activeTab={tab}
      onTabChange={setTab}
      rightActions={
        <div className="flex items-center gap-2 flex-wrap">
          <span
            title={onlineUsers.map((u) => u.name).join(", ") || "Connecting..."}
            className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-[#121214] border border-white/[0.08] text-[11px] font-mono tabular-nums text-[#a1a1a6]"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                socketConnected ? "bg-[#4cc38a]" : "bg-[#55555c]"
              }`}
            />
            {onlineUsers.length} online
          </span>
          <button
            onClick={() => navigate("/tools/collab")}
            className="h-7 px-2.5 rounded-md bg-transparent hover:bg-white/[0.06] border border-white/[0.08] text-[12px] text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150"
          >
            All projects
          </button>
          <select
            value={service}
            onChange={(e) => setService(e.target.value)}
            className="h-7 bg-[#121214] border border-white/[0.08] hover:border-white/[0.14] rounded-md px-2 text-[12px] text-[#ededed] focus:outline-none focus:border-[#3b82f6]"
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
      {error && (
        <div className="bg-[#19191b] border border-[#e5484d]/30 text-[#e5484d] rounded-lg px-4 py-3 text-xs">
          {error}
        </div>
      )}

      {tab === "channels" && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 h-[64vh] min-h-[460px]">
          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4 flex flex-col justify-between">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#85858b] px-2 pb-1">Text channels</p>
              {workspace.channels.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => setActiveChannelId(ch.id)}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors duration-150 ${
                    activeChannelId === ch.id
                      ? "bg-[#232325] text-[#ededed] border border-white/[0.08]"
                      : "text-[#85858b] hover:bg-white/[0.03] hover:text-[#ededed] border border-transparent"
                  }`}
                >
                  <Hash className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                  {ch.name}
                </button>
              ))}
            </div>

            {workspace.canManage && (
              <form
                onSubmit={handleCreateChannel}
                className="pt-3 border-t border-white/[0.06] flex gap-1.5"
              >
                <input
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="new-channel"
                  className="flex-1 min-w-0 h-8 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-2.5 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-8 w-8 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[#ededed] flex items-center justify-center transition-colors duration-150"
                  aria-label="Create channel"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-3 bg-[#19191b] border border-white/[0.08] rounded-xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between bg-[#0f0f10]">
              <span className="text-xs font-medium text-[#ededed] flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-[#85858b]" strokeWidth={1.5} />
                {workspace.channels.find((c) => c.id === activeChannelId)?.name || "general"}
              </span>
              <button
                type="button"
                disabled={sendingMsg}
                onClick={() => handleSendMessage(null, "@ai standup")}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[#ededed] text-[11px] font-medium transition-colors duration-150"
              >
                <Bot className="w-3.5 h-3.5 text-[#3b82f6]" strokeWidth={1.5} />
                AI standup digest
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg p-3.5 text-xs space-y-1.5 border ${
                    m.is_ai
                      ? "bg-[#0f0f10] border-[#3b82f6]/30"
                      : "bg-[#0f0f10] border-white/[0.06]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-medium inline-flex items-center gap-1.5 ${
                        m.is_ai ? "text-[#93c5fd]" : "text-[#ededed]"
                      }`}
                    >
                      {m.is_ai && <Bot className="w-3.5 h-3.5" strokeWidth={1.5} />}
                      {m.sender_name}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-[#85858b]">
                      {new Date(m.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <div className="prose prose-invert prose-xs max-w-none text-[#a1a1a6] leading-relaxed">
                    <ReactMarkdown>{m.content}</ReactMarkdown>
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {typingUsers.length > 0 && (
              <div className="px-4 py-1.5 text-[11px] font-mono text-[#85858b] bg-[#0f0f10] border-t border-white/[0.04]">
                {typingUsers.map((u) => u.userName).join(", ")}{" "}
                {typingUsers.length === 1 ? "is" : "are"} typing...
              </div>
            )}

            <form
              onSubmit={(e) => {
                if (socketRef.current && activeChannelId) {
                  socketRef.current.emit("typing:stop", { projectId, channelId: activeChannelId });
                }
                handleSendMessage(e);
              }}
              className="p-3 border-t border-white/[0.08] bg-[#0f0f10] flex gap-2"
            >
              <input
                value={msgInput}
                onChange={(e) => {
                  setMsgInput(e.target.value);
                  if (socketRef.current && activeChannelId) {
                    socketRef.current.emit("typing:start", {
                      projectId,
                      channelId: activeChannelId,
                    });
                    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
                    typingTimerRef.current = setTimeout(() => {
                      socketRef.current?.emit("typing:stop", {
                        projectId,
                        channelId: activeChannelId,
                      });
                    }, 1800);
                  }
                }}
                placeholder="Message channel... (start with @ai to ask the team copilot)"
                className="flex-1 h-9 bg-[#19191b] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-sm text-[#ededed] placeholder-[#55555c] focus:outline-none transition-colors duration-150"
              />
              <button
                type="submit"
                disabled={sendingMsg || !msgInput.trim()}
                className="h-9 px-3.5 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-40 text-[#141415] inline-flex items-center justify-center transition-colors duration-150"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === "kanban" && (
        <div className="space-y-4">
          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <form onSubmit={handleCreateTask} className="flex flex-wrap items-center gap-2 flex-1">
              <input
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="New task title (e.g., Implement OAuth callback)..."
                className="flex-1 min-w-[200px] h-8 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
              />
              <select
                value={newTaskAssignee}
                onChange={(e) => setNewTaskAssignee(e.target.value)}
                className="h-8 bg-[#0f0f10] border border-white/[0.08] rounded-lg px-2.5 text-xs text-[#ededed]"
              >
                <option value="">Unassigned</option>
                {workspace.members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.user_name} ({m.role})
                  </option>
                ))}
              </select>
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value)}
                className="h-8 bg-[#0f0f10] border border-white/[0.08] rounded-lg px-2.5 text-xs text-[#ededed]"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <button
                type="submit"
                className="h-8 px-3 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors duration-150"
              >
                Add task
              </button>
            </form>

            <button
              onClick={handleAutoPlanSprint}
              disabled={planningSprint}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] disabled:opacity-40 text-[#ededed] text-xs font-medium transition-colors duration-150"
            >
              <ListChecks className="w-3.5 h-3.5 text-[#3b82f6]" strokeWidth={1.5} />
              {planningSprint ? "Planning sprint..." : "Auto-plan sprint"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {KANBAN_COLS.map((col) => {
              const colTasks = workspace.tasks.filter((t) => t.status === col.id);
              return (
                <div
                  key={col.id}
                  className={`bg-[#19191b] border border-white/[0.08] border-t-2 ${col.accent} rounded-xl p-3.5 space-y-3 min-h-[320px]`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-medium text-[#ededed]">{col.label}</h3>
                    <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded bg-[#0f0f10] text-[#85858b]">
                      {colTasks.length}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {colTasks.map((t) => (
                      <div
                        key={t.id}
                        className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-medium text-[#ededed] leading-snug">
                            {t.title}
                          </p>
                          <button
                            onClick={() => handleDeleteTask(t.id)}
                            className="text-[#55555c] hover:text-[#e5484d] shrink-0 transition-colors duration-150"
                            aria-label="Delete task"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                        <div className="flex items-center justify-between text-[10px]">
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono capitalize ${
                              t.priority === "high"
                                ? "bg-[#e5484d]/15 text-[#e5484d]"
                                : t.priority === "medium"
                                ? "bg-[#e5a84b]/15 text-[#e5a84b]"
                                : "bg-white/[0.05] text-[#85858b]"
                            }`}
                          >
                            {t.priority}
                          </span>
                          <span className="text-[#a1a1a6] truncate max-w-[110px]">
                            {t.assignee_name}
                          </span>
                        </div>
                        <select
                          value={t.status}
                          onChange={(e) => handleMoveTask(t.id, e.target.value)}
                          className="w-full h-7 bg-[#19191b] border border-white/[0.08] rounded-md px-2 text-[11px] text-[#a1a1a6]"
                        >
                          {KANBAN_COLS.map((c) => (
                            <option key={c.id} value={c.id}>
                              Move → {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "docs" && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 min-h-[500px]">
          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#85858b]">Workspace docs</p>
              <button
                onClick={handleCreateDoc}
                className="text-xs text-[#3b82f6] hover:text-[#60a5fa] inline-flex items-center gap-1 transition-colors duration-150"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.5} /> New
              </button>
            </div>

            <div className="space-y-1">
              {workspace.docs.map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => handleSelectDoc(doc)}
                  className={`group w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors duration-150 ${
                    activeDocId === doc.id
                      ? "bg-[#232325] border border-white/[0.08] text-[#ededed]"
                      : "text-[#85858b] hover:bg-white/[0.03] hover:text-[#ededed] border border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-[#85858b] shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{doc.title}</span>
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteDoc(doc.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-[#85858b] hover:text-[#e5484d] transition-colors duration-150 shrink-0"
                    aria-label="Delete document"
                  >
                    <Trash2 className="w-3 h-3" strokeWidth={1.5} />
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={handleGenerateHackathonKit}
              disabled={generatingKit}
              className="w-full h-8 px-3 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] disabled:opacity-40 text-[#ededed] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors duration-150"
            >
              <Trophy className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
              {generatingKit ? "Generating kit..." : "Generate pitch & README"}
            </button>
          </div>

          <div className="lg:col-span-3 bg-[#19191b] border border-white/[0.08] rounded-xl p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <input
                  value={docTitle}
                  onChange={(e) => {
                    setDocTitle(e.target.value);
                    setDocDirty(true);
                  }}
                  className="flex-1 bg-transparent text-base font-medium text-[#ededed] focus:outline-none min-w-0"
                />
                {docDirty && (
                  <span className="text-[11px] font-mono text-[#e5a84b] shrink-0">Unsaved</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setDocPreview((v) => !v)}
                  className="h-8 px-3 rounded-lg bg-[#0f0f10] hover:bg-[#232325] border border-white/[0.08] text-xs text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150"
                >
                  {docPreview ? "Edit markdown" : "Preview"}
                </button>
                <button
                  onClick={() => downloadMarkdown(`${docTitle || "team-doc"}.md`, docContent)}
                  className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#0f0f10] hover:bg-[#232325] border border-white/[0.08] text-xs text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.5} /> .md
                </button>
                <button
                  onClick={handleSaveDoc}
                  disabled={savingDoc}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors duration-150"
                >
                  <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {savingDoc ? "Saving..." : "Save"}
                </button>
              </div>
            </div>

            {docPreview ? (
              <div className="flex-1 prose prose-invert prose-sm max-w-none overflow-y-auto p-2">
                <ReactMarkdown>{docContent}</ReactMarkdown>
              </div>
            ) : (
              <textarea
                rows={16}
                value={docContent}
                onChange={(e) => {
                  setDocContent(e.target.value);
                  setDocDirty(true);
                }}
                className="flex-1 w-full bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-4 text-sm font-mono text-[#ededed] focus:outline-none resize-none"
              />
            )}
          </div>
        </div>
      )}

      {tab === "team" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-medium text-[#ededed] tabular-nums">
              Team members ({workspace.members.length}/{workspace.project.max_members})
            </h3>
            <div className="space-y-2.5">
              {workspace.members.map((m) => (
                <div
                  key={m.user_id}
                  className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-medium text-[#ededed]">{m.user_name}</p>
                    <p className="text-[11px] font-mono text-[#85858b]">
                      Joined {new Date(m.joined_at).toLocaleDateString()}
                    </p>
                  </div>

                  {workspace.canManage && m.role !== "Owner" ? (
                    <select
                      value={m.role}
                      onChange={(e) => handleRoleChange(m.user_id, e.target.value)}
                      className="h-8 bg-[#19191b] border border-white/[0.1] rounded-lg px-2.5 text-xs text-[#ededed]"
                    >
                      {ROLES.filter((r) => r !== "Owner").map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs px-2.5 py-0.5 rounded-md bg-[#232325] border border-white/[0.08] text-[#ededed]">
                      {m.role}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-medium text-[#ededed] tabular-nums">
              Incoming join requests ({pendingReqs.length})
            </h3>
            {!workspace.canManage ? (
              <p className="text-xs text-[#85858b]">
                Only Team Owners and Tech Leads can review join requests.
              </p>
            ) : pendingReqs.length === 0 ? (
              <p className="text-xs text-[#85858b]">
                No pending join requests right now.
              </p>
            ) : (
              <div className="space-y-3">
                {pendingReqs.map((r) => {
                  const card = r.applicantCard;
                  return (
                    <div
                      key={r.id}
                      className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-[#ededed]">{r.applicant_name}</p>
                          <p className="text-[11px] text-[#85858b]">
                            Applying for <span className="text-[#ededed]">{r.requested_role}</span>
                            {card?.experienceLevel ? ` · ${card.experienceLevel}` : ""}
                          </p>
                        </div>
                        {r.match && (
                          <span className="text-xs font-mono tabular-nums px-2 py-0.5 rounded-md bg-[#4cc38a]/10 border border-[#4cc38a]/25 text-[#4cc38a]">
                            {r.match.score}% match
                          </span>
                        )}
                      </div>

                      {r.message && (
                        <p className="text-xs text-[#a1a1a6] italic">&ldquo;{r.message}&rdquo;</p>
                      )}

                      {card && (
                        <div className="bg-[#19191b] border border-white/[0.06] rounded-lg p-3 space-y-2 text-xs">
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#a1a1a6] tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Flame className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                              {card.codingStats?.currentStreak || 0}d streak ·{" "}
                              {card.codingStats?.totalSolved || 0} Blind 75 solved
                            </span>
                            {card.githubUrl && (
                              <a
                                href={
                                  card.githubUrl.startsWith("http")
                                    ? card.githubUrl
                                    : `https://github.com/${card.githubUrl}`
                                }
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[#3b82f6] hover:text-[#60a5fa]"
                              >
                                <Github className="w-3.5 h-3.5" strokeWidth={1.5} /> GitHub
                              </a>
                            )}
                          </div>
                          {card.skills?.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {card.skills.slice(0, 8).map((s) => (
                                <span
                                  key={s}
                                  className="text-[10px] px-2 py-0.5 rounded bg-[#0f0f10] border border-white/[0.06] text-[#a1a1a6]"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          onClick={() => handleReviewRequest(r.id, "accept", r.requested_role)}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors duration-150"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Accept
                        </button>
                        <button
                          onClick={() => handleReviewRequest(r.id, "reject")}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#19191b] hover:bg-[#e5484d]/15 border border-white/[0.08] text-[#a1a1a6] hover:text-[#e5484d] text-xs font-medium transition-colors duration-150"
                        >
                          <XCircle className="w-3.5 h-3.5" strokeWidth={1.5} /> Decline
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </ToolLayout>
  );
}
