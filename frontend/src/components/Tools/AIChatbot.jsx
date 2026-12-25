import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import {
  Bot,
  Send,
  Trash2,
  User,
  Wrench,
  Copy,
  Check,
  Zap,
  ArrowUpRight,
  Square,
  RotateCcw,
} from "lucide-react";
import { apiClient, authFetch } from "../../api";
import ToolLayout from "./shared/ToolLayout";
import HistoryDrawer from "./shared/HistoryDrawer";
import { useToolHistory } from "../../hooks/useToolHistory";

const PROVIDERS = [
  { id: "gemini", label: "Gemini 2.0" },
  { id: "openrouter", label: "Meta Muse Ember (Free)" },
  { id: "nemotron", label: "NVIDIA Nemotron 3.5 (Free)" },
  { id: "gemma4", label: "Google Gemma 4 26B (Free)" },
  { id: "ollama", label: "Ollama" },
];

const STARTER_PROMPTS = [
  "Search my knowledge base and summarize key concepts",
  "Create a 5-step study roadmap for System Design",
  "Explain Reciprocal Rank Fusion in Hybrid RAG",
  "Save a note to review dynamic programming graphs",
];

function CodeBlock({ inline, className, children, ...props }) {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || "");
  const code = String(children).replace(/\n$/, "");

  if (inline || !match) {
    return (
      <code
        className="px-1.5 py-0.5 rounded-[4px] bg-[#232325] text-[#ededed] text-[12px] font-mono"
        {...props}
      >
        {children}
      </code>
    );
  }

  return (
    <div className="code-block-dark my-3 rounded-[10px] overflow-hidden border border-[#2c2b29] bg-[#171717]">
      <div className="flex items-center justify-between px-3 h-8 bg-[#22211f] border-b border-white/10 font-mono text-[12px] text-[#a8a29e]">
        <span>{match[1]}</span>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard.writeText(code).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex items-center gap-1.5 text-[#d6d3d1] hover:text-white transition-colors duration-150"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 stroke-[1.5] text-[#4cc38a]" />
          ) : (
            <Copy className="w-3.5 h-3.5 stroke-[1.5]" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <SyntaxHighlighter
        style={vscDarkPlus}
        language={match[1]}
        PreTag="div"
        customStyle={{ margin: 0, background: "transparent", fontSize: "13px", padding: "12px" }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

const MARKDOWN_COMPONENTS = { code: CodeBlock };

const MessageBubble = memo(function MessageBubble({ msg, isLastBot, isLoading, onRegenerate }) {
  const [copiedReply, setCopiedReply] = useState(false);
  const [expandedCiteKey, setExpandedCiteKey] = useState(null);

  const handleCopyReply = () => {
    if (!msg.text) return;
    navigator.clipboard.writeText(msg.text).catch(() => {});
    setCopiedReply(true);
    setTimeout(() => setCopiedReply(false), 1500);
  };

  return (
    <div className={`flex gap-3 ${msg.sender === "user" ? "justify-end" : "justify-start"}`}>
      {msg.sender === "bot" && (
        <div className="w-8 h-8 rounded-[8px] bg-[#232325] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
          <Bot className="w-4 h-4 stroke-[1.5] text-[#a1a1a6]" />
        </div>
      )}

      <div
        className={`max-w-[78%] rounded-2xl px-4 py-3 text-[14px] leading-[22px] ${
          msg.sender === "user"
            ? "paper-btn-ink whitespace-pre-wrap"
            : "bg-white border border-[#d9d6d0] text-[#171717] shadow-[0_8px_24px_-20px_rgba(90,78,62,0.28)]"
        }`}
      >
        {msg.trace && msg.trace.length > 0 && (
          <div className="mb-3 pb-3 border-b border-white/[0.08] space-y-2">
            <p className="font-mono text-[12px] text-[#85858b] tabular-nums">
              Tool trace · {msg.trace.length} {msg.trace.length === 1 ? "step" : "steps"}
            </p>
            {msg.trace.map((t) => (
              <div
                key={t.step}
                className="bg-[#19191b] border border-white/[0.08] rounded-[8px] px-3 py-2 text-[12px]"
              >
                <div className="flex items-center justify-between gap-2 font-mono">
                  <span className={t.ok === false ? "text-[#e5484d]" : "text-[#3b82f6]"}>
                    {String(t.step).padStart(2, "0")} {t.tool}()
                  </span>
                  <span className="text-[#85858b] tabular-nums">{t.durationMs}ms</span>
                </div>
                <p className="text-[#a1a1a6] mt-1">{t.summary}</p>
              </div>
            ))}
          </div>
        )}

        {msg.sender === "user" ? (
          <span>{msg.text}</span>
        ) : msg.text ? (
          <div className="prose prose-invert prose-sm max-w-none">
            <ReactMarkdown components={MARKDOWN_COMPONENTS}>{msg.text}</ReactMarkdown>
          </div>
        ) : (
          <span className="font-mono text-[12px] text-[#85858b]">Generating...</span>
        )}

        {msg.citations && msg.citations.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-white/[0.08] space-y-2">
            <div className="flex flex-wrap gap-2">
              {msg.citations.map((c) => {
                const key = `${c.documentId}-${c.chunkIndex}`;
                const active = expandedCiteKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setExpandedCiteKey(active ? null : key)}
                    className={`font-mono text-[12px] px-2 py-0.5 rounded-[6px] border transition-colors duration-150 ${
                      active
                        ? "bg-[#232325] border-[#3b82f6]/50 text-[#ededed]"
                        : "bg-[#19191b] border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed]"
                    }`}
                  >
                    [{c.index}] {c.title}
                  </button>
                );
              })}
            </div>
            {expandedCiteKey && (
              <div className="bg-[#0f0f10] border border-white/[0.08] rounded-lg p-2.5 text-xs text-[#a1a1a6] leading-relaxed">
                {msg.citations.find(
                  (c) => `${c.documentId}-${c.chunkIndex}` === expandedCiteKey
                )?.snippet || "No preview snippet available."}
              </div>
            )}
          </div>
        )}

        {msg.sender === "bot" && msg.text && (
          <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono text-[11px] text-[#85858b] tabular-nums flex flex-wrap gap-3">
              {msg.meta && (
                <>
                  <span>
                    {msg.meta.actualProvider}
                    {msg.meta.fallbackUsed ? " (failover)" : ""}
                  </span>
                  {msg.meta.ttftMs != null && <span>TTFT {msg.meta.ttftMs}ms</span>}
                  {msg.meta.latencyMs != null && <span>Total {msg.meta.latencyMs}ms</span>}
                  {msg.meta.cacheHit && <span className="text-[#4cc38a]">Cache hit</span>}
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyReply}
                className="h-6 px-2 rounded-md text-[11px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] inline-flex items-center gap-1 transition-colors duration-150"
              >
                {copiedReply ? (
                  <Check className="w-3 h-3 text-[#4cc38a]" strokeWidth={1.5} />
                ) : (
                  <Copy className="w-3 h-3" strokeWidth={1.5} />
                )}
                {copiedReply ? "Copied" : "Copy"}
              </button>
              {isLastBot && !isLoading && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="h-6 px-2 rounded-md text-[11px] text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] inline-flex items-center gap-1 transition-colors duration-150"
                >
                  <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
                  Regenerate
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {msg.sender === "user" && (
        <div className="w-8 h-8 rounded-[8px] bg-[#232325] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
          <User className="w-4 h-4 stroke-[1.5] text-[#a1a1a6]" />
        </div>
      )}
    </div>
  );
});

const AGENT_STORAGE_KEY = "student_ai_hub_agent_messages_v1";

function loadSavedMessages() {
  try {
    const raw = localStorage.getItem(AGENT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export default function AIChatbot() {
  const [mode, setMode] = useState("agent");
  const [selectedService, setSelectedService] = useState("nemotron");
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [messages, setMessages] = useState(loadSavedMessages);

  useEffect(() => {
    try {
      const completed = messages.filter((m) => m.text).slice(-30);
      localStorage.setItem(AGENT_STORAGE_KEY, JSON.stringify(completed));
    } catch {}
  }, [messages]);

  const endRef = useRef(null);
  const abortRef = useRef(null);
  const textareaRef = useRef(null);
  const history = useToolHistory("agent");

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isLoading]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "40px";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const handleStop = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsLoading(false);
  }, []);

  const sendMessage = useCallback(
    async (promptText, overrideHistory = null) => {
      const userMessage = (promptText ?? input).trim();
      if (!userMessage || isLoading) return;

      const priorHistory = (overrideHistory ?? messages)
        .filter((m) => m.text)
        .slice(-6)
        .map((m) => ({
          role: m.sender === "bot" ? "assistant" : "user",
          content: m.text,
        }));

      const userMsgObj = { id: Date.now(), sender: "user", text: userMessage };
      const botId = Date.now() + 1;

      setMessages((prev) => [
        ...(overrideHistory ?? prev),
        userMsgObj,
        { id: botId, sender: "bot", text: "", trace: [], citations: [], meta: null },
      ]);
      setInput("");
      setIsLoading(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        if (mode === "agent") {
          const res = await apiClient.post(
            "/api/agent/chat",
            {
              message: userMessage,
              history: priorHistory,
              service: selectedService,
            },
            { signal: controller.signal }
          );

          const { answer, trace = [], citations = [], meta = null } = res.data;
          const botMsg = { id: botId, sender: "bot", text: answer, trace, citations, meta };

          setMessages((prev) => prev.map((m) => (m.id === botId ? botMsg : m)));

          history.saveEntry({
            type: "agent",
            title: userMessage.slice(0, 120),
            input: { prompt: userMessage, mode: "agent" },
            output: { answer, trace, citations, meta },
            provider: meta?.actualProvider || selectedService,
          });
        } else {
          const response = await authFetch("/api/generate/stream", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              prompt: userMessage,
              history: priorHistory,
              service: selectedService,
            }),
            signal: controller.signal,
          });

          if (!response.ok || !response.body) {
            let errText = `API error ${response.status}`;
            try {
              const errJson = await response.json();
              if (errJson?.error) errText = errJson.error;
            } catch {}
            throw new Error(errText);
          }

          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let accumulated = "";
          let finalMeta = null;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const events = buffer.split("\n\n");
            buffer = events.pop() || "";

            for (const raw of events) {
              const line = raw.trim();
              if (!line.startsWith("data:")) continue;
              const payload = JSON.parse(line.slice(5).trim());
              if (payload.type === "token" && payload.token) {
                accumulated += payload.token;
                setMessages((prev) =>
                  prev.map((m) => (m.id === botId ? { ...m, text: accumulated } : m))
                );
              } else if (payload.type === "done") {
                finalMeta = payload.meta || null;
                setMessages((prev) =>
                  prev.map((m) => (m.id === botId ? { ...m, meta: finalMeta } : m))
                );
              } else if (payload.type === "error") {
                throw new Error(payload.error || "Stream error");
              }
            }
          }

          history.saveEntry({
            type: "agent",
            title: userMessage.slice(0, 120),
            input: { prompt: userMessage, mode: "stream" },
            output: { answer: accumulated, meta: finalMeta },
            provider: finalMeta?.actualProvider || selectedService,
          });
        }
      } catch (err) {
        if (err.name === "AbortError" || err.code === "ERR_CANCELED") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botId && !m.text ? { ...m, text: "_Generation stopped._" } : m
            )
          );
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botId
                ? {
                    ...m,
                    text: `Request failed: ${err.response?.data?.error || err.message}`,
                  }
                : m
            )
          );
        }
      } finally {
        abortRef.current = null;
        setIsLoading(false);
      }
    },
    [input, isLoading, messages, mode, selectedService, history]
  );

  const handleRegenerate = useCallback(() => {
    if (isLoading || messages.length < 2) return;
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.sender === "user");
    if (lastUserIdx === -1) return;
    const actualIdx = messages.length - 1 - lastUserIdx;
    const lastUserPrompt = messages[actualIdx].text;
    const trimmed = messages.slice(0, actualIdx);
    sendMessage(lastUserPrompt, trimmed);
  }, [isLoading, messages, sendMessage]);

  const handleRestoreHistory = (item) => {
    const prompt = item.input_payload?.prompt || item.title;
    const out = item.output_payload || {};
    setMessages([
      { id: Date.now(), sender: "user", text: prompt },
      {
        id: Date.now() + 1,
        sender: "bot",
        text: out.answer || "",
        trace: out.trace || [],
        citations: out.citations || [],
        meta: out.meta || null,
      },
    ]);
  };

  return (
    <ToolLayout
      title="Agent"
      fullBleed
      tabs={[
        { id: "agent", label: "Tool agent" },
        { id: "stream", label: "Stream" },
      ]}
      activeTab={mode}
      onTabChange={setMode}
      onOpenHistory={() => setHistoryOpen(true)}
      historyCount={history.items.length}
      rightActions={
        <div className="flex items-center gap-2">
          <select
            value={selectedService}
            onChange={(e) => setSelectedService(e.target.value)}
            className="h-7 bg-[#121214] border border-white/[0.08] rounded-md px-2.5 text-[12px] text-[#ededed] focus:outline-none focus:border-[#3b82f6]"
          >
            {PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              handleStop();
              setMessages([]);
            }}
            title="Clear session"
            className="h-7 w-7 inline-flex items-center justify-center rounded-md bg-transparent hover:bg-white/[0.06] border border-white/[0.08] text-[#85858b] hover:text-[#e5484d] transition-colors duration-150"
          >
            <Trash2 className="w-3.5 h-3.5 stroke-[1.5]" />
          </button>
        </div>
      }
    >
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="flex-1 overflow-y-auto px-6 py-6">
          <div className="max-w-3xl mx-auto space-y-6">
            {messages.length === 0 && (
              <div className="pt-12 space-y-6">
                <div className="space-y-1">
                  <p className="text-[15px] font-medium text-[#ededed]">
                    Start a query or tool action
                  </p>
                  <p className="text-[13px] text-[#85858b]">
                    Multi-turn memory enabled (last 6 turns). Tool agent searches indexed PDFs, manages roadmaps, and saves notes.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {STARTER_PROMPTS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => sendMessage(sp)}
                      className="text-left text-[13px] leading-[18px] bg-[#121214] hover:bg-[#1a1a1d] border border-white/[0.07] rounded-lg p-3.5 text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150 flex items-start justify-between gap-3"
                    >
                      <span>{sp}</span>
                      <ArrowUpRight className="w-4 h-4 stroke-[1.5] text-[#6e6e73] shrink-0 mt-0.5" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, idx) => (
              <MessageBubble
                key={msg.id}
                msg={msg}
                isLastBot={msg.sender === "bot" && idx === messages.length - 1}
                isLoading={isLoading}
                onRegenerate={handleRegenerate}
              />
            ))}
            <div ref={endRef} />
          </div>
        </div>

        <div className="border-t border-white/[0.07] bg-[#0c0c0d] px-6 py-3.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="max-w-3xl mx-auto flex items-end gap-2"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={
                mode === "agent"
                  ? "Message agent (Enter to send, Shift+Enter for newline)"
                  : "Message stream (Enter to send, Shift+Enter for newline)"
              }
              className="flex-1 min-h-[40px] max-h-[160px] bg-[#121214] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3.5 py-2 text-[13px] text-[#ededed] placeholder-[#6e6e73] focus:outline-none resize-none leading-snug"
            />
            {isLoading ? (
              <button
                type="button"
                onClick={handleStop}
                className="h-10 px-3.5 rounded-lg bg-[#e5484d]/15 hover:bg-[#e5484d]/25 border border-[#e5484d]/30 text-[#e5484d] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors duration-150 shrink-0"
              >
                <Square className="w-3.5 h-3.5 stroke-[1.5]" />
                Stop
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="h-10 px-4 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-40 text-[#0c0c0d] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors duration-150 shrink-0"
              >
                <Send className="w-3.5 h-3.5 stroke-[1.5]" />
                Send
              </button>
            )}
          </form>
        </div>
      </div>

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Agent history"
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
