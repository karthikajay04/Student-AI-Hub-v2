import React, { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  BookOpen,
  FileText,
  Youtube,
  Search,
  Trash2,
  Upload,
  CheckCircle2,
  RefreshCw,
  Layers,
  Download,
  Copy,
  Check,
  RotateCcw,
} from "lucide-react";
import { apiClient } from "../../api";
import ToolLayout from "./shared/ToolLayout";
import HistoryDrawer from "./shared/HistoryDrawer";
import { useToolHistory } from "../../hooks/useToolHistory";
import { downloadMarkdown } from "../../utils/exportReport";

const RAG_STORAGE_KEY = "student_ai_hub_rag_workspace_v1";

function loadSavedRagState() {
  try {
    const raw = localStorage.getItem(RAG_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {};
}

export default function KnowledgeHub() {
  const saved = loadSavedRagState();
  const [activeTab, setActiveTab] = useState("rag");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [service, setService] = useState("nemotron");

  const [documents, setDocuments] = useState([]);
  const [docsError, setDocsError] = useState("");
  const [selectedDocId, setSelectedDocId] = useState("");

  const [query, setQuery] = useState(saved.query || "");
  const [answer, setAnswer] = useState(saved.answer || "");
  const [copiedAnswer, setCopiedAnswer] = useState(false);
  const [citations, setCitations] = useState(saved.citations || []);
  const [retrievalMeta, setRetrievalMeta] = useState(saved.retrievalMeta || null);
  const [ragLoading, setRagLoading] = useState(false);
  const [ragError, setRagError] = useState("");

  const [docFile, setDocFile] = useState(null);
  const [rawText, setRawText] = useState(saved.rawText || "");
  const [textSummary, setTextSummary] = useState(saved.textSummary || "");
  const [textLoading, setTextLoading] = useState(false);
  const [textError, setTextError] = useState("");
  const [indexedBadge, setIndexedBadge] = useState("");

  const [videoUrl, setVideoUrl] = useState(saved.videoUrl || "");
  const [manualTranscript, setManualTranscript] = useState("");
  const [needsManual, setNeedsManual] = useState(false);
  const [videoSummary, setVideoSummary] = useState(saved.videoSummary || "");
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState("");

  const [fcTopic, setFcTopic] = useState("");
  const [flashcards, setFlashcards] = useState(saved.flashcards || []);
  const [quiz, setQuiz] = useState(saved.quiz || []);
  const [flippedIds, setFlippedIds] = useState({});
  const [quizAnswers, setQuizAnswers] = useState({});
  const [fcLoading, setFcLoading] = useState(false);
  const [fcError, setFcError] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(
        RAG_STORAGE_KEY,
        JSON.stringify({
          query,
          answer,
          citations,
          retrievalMeta,
          rawText: rawText.slice(0, 6000),
          textSummary,
          videoUrl,
          videoSummary,
          flashcards,
          quiz,
        })
      );
    } catch {}
  }, [query, answer, citations, retrievalMeta, rawText, textSummary, videoUrl, videoSummary, flashcards, quiz]);

  const history = useToolHistory("rag");

  const fetchDocs = async () => {
    setDocsError("");
    try {
      const res = await apiClient.get("/api/rag/documents");
      setDocuments(res.data.documents || []);
    } catch (err) {
      setDocsError(err.response?.data?.error || "Could not load indexed documents.");
    }
  };

  useEffect(() => {
    fetchDocs();
  }, []);

  const handleRagQuery = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setRagLoading(true);
    setRagError("");
    setAnswer("");
    setCitations([]);
    try {
      const res = await apiClient.post("/api/rag/query", {
        query: query.trim(),
        documentId: selectedDocId || null,
        service,
      });
      setAnswer(res.data.answer);
      setCitations(res.data.citations || []);
      setRetrievalMeta(res.data.retrievalMeta || null);
      history.saveEntry({
        type: "rag",
        title: `RAG: ${query.trim().slice(0, 100)}`,
        input: { tab: "rag", query: query.trim() },
        output: {
          answer: res.data.answer,
          citations: res.data.citations || [],
          retrievalMeta: res.data.retrievalMeta || null,
        },
        provider: res.data.meta?.actualProvider || service,
      });
    } catch (err) {
      setRagError(err.response?.data?.error || "Failed to query knowledge base.");
    } finally {
      setRagLoading(false);
    }
  };

  const handleSummarizeText = async () => {
    if (!docFile && !rawText.trim()) {
      setTextError("Upload a PDF or paste text first.");
      return;
    }
    setTextLoading(true);
    setTextError("");
    setTextSummary("");
    setIndexedBadge("");
    try {
      let summary = "";
      if (docFile) {
        const fd = new FormData();
        fd.append("file", docFile);
        fd.append("service", service);
        fd.append("indexToKnowledgeBase", "true");
        const res = await apiClient.post("/api/summarize-text", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        summary = res.data.summary;
        if (res.data.ragIndexed) {
          setIndexedBadge(`Indexed ${res.data.ragIndexed.chunksIndexed} chunks`);
          fetchDocs();
        }
      } else {
        const res = await apiClient.post("/api/generate", {
          prompt: `Summarize the following text clearly in concise markdown:\n\n${rawText}`,
          service,
        });
        summary = res.data.text;
        try {
          const ing = await apiClient.post("/api/rag/ingest", {
            title: rawText.trim().slice(0, 60),
            content: rawText.trim(),
            sourceType: "text",
          });
          setIndexedBadge(
            `Indexed ${ing.data.chunksIndexed} chunks${ing.data.truncated ? " (capped at 120)" : ""}`
          );
          fetchDocs();
        } catch (ingErr) {
          setTextError(ingErr.response?.data?.error || "Summary generated, but indexing failed.");
        }
      }
      setTextSummary(summary);
      history.saveEntry({
        type: "rag",
        title: `Doc: ${docFile ? docFile.name : rawText.trim().slice(0, 80)}`,
        input: { tab: "text", rawText: rawText.slice(0, 400) },
        output: { summary },
        provider: service,
      });
    } catch (err) {
      setTextError(err.response?.data?.error || "Failed to summarize document.");
    } finally {
      setTextLoading(false);
    }
  };

  const handleSummarizeVideo = async () => {
    if (!videoUrl.trim()) {
      setVideoError("Enter a YouTube URL.");
      return;
    }
    setVideoLoading(true);
    setVideoError("");
    setVideoSummary("");
    setIndexedBadge("");
    try {
      const res = await apiClient.post("/api/summarize-video", {
        videoUrl: videoUrl.trim(),
        transcriptText: manualTranscript.trim() || undefined,
        service,
        indexToKnowledgeBase: true,
      });
      if (res.data.requiresManualTranscript) {
        setNeedsManual(true);
        setVideoError(res.data.error);
        return;
      }
      setVideoSummary(res.data.summary);
      setNeedsManual(false);
      if (res.data.ragIndexed) {
        setIndexedBadge(`Indexed ${res.data.ragIndexed.chunksIndexed} chunks`);
        fetchDocs();
      }
      history.saveEntry({
        type: "rag",
        title: `YouTube: ${videoUrl.trim()}`,
        input: { tab: "video", videoUrl: videoUrl.trim() },
        output: { summary: res.data.summary },
        provider: res.data.source || service,
      });
    } catch (err) {
      if (err.response?.data?.requiresManualTranscript) setNeedsManual(true);
      setVideoError(err.response?.data?.error || "Failed to summarize video.");
    } finally {
      setVideoLoading(false);
    }
  };

  const handleGenerateFlashcards = async () => {
    setFcLoading(true);
    setFcError("");
    setFlippedIds({});
    setQuizAnswers({});
    try {
      const res = await apiClient.post("/api/rag/flashcards", {
        topic: fcTopic.trim(),
        rawText: rawText.trim() || undefined,
        service,
      });
      setFlashcards(res.data.flashcards || []);
      setQuiz(res.data.quiz || []);
    } catch (err) {
      setFcError(err.response?.data?.error || "Failed to generate flashcards.");
    } finally {
      setFcLoading(false);
    }
  };

  const handleDeleteDoc = async (id) => {
    setDocsError("");
    try {
      await apiClient.delete(`/api/rag/documents/${id}`);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      if (String(selectedDocId) === String(id)) {
        setSelectedDocId("");
      }
    } catch (err) {
      setDocsError(err.response?.data?.error || "Could not delete document.");
    }
  };

  const handleCopyAnswer = () => {
    if (!answer) return;
    navigator.clipboard.writeText(answer).catch(() => {});
    setCopiedAnswer(true);
    setTimeout(() => setCopiedAnswer(false), 1500);
  };

  const handleToggleFlipAll = () => {
    const allFlipped = flashcards.length > 0 && flashcards.every((fc) => flippedIds[fc.id]);
    if (allFlipped) {
      setFlippedIds({});
    } else {
      const next = {};
      flashcards.forEach((fc) => {
        next[fc.id] = true;
      });
      setFlippedIds(next);
    }
  };

  const handleRestoreHistory = (item) => {
    const tab = item.input_payload?.tab || "rag";
    setActiveTab(tab);
    if (tab === "rag") {
      setQuery(item.input_payload?.query || "");
      setAnswer(item.output_payload?.answer || "");
      setCitations(item.output_payload?.citations || []);
      setRetrievalMeta(item.output_payload?.retrievalMeta || null);
    } else if (tab === "text") {
      setRawText(item.input_payload?.rawText || "");
      setTextSummary(item.output_payload?.summary || "");
    } else if (tab === "video") {
      setVideoUrl(item.input_payload?.videoUrl || "");
      setVideoSummary(item.output_payload?.summary || "");
    }
  };

  const answeredCount = Object.keys(quizAnswers).length;
  const correctCount = quiz.filter((q) => quizAnswers[q.id] === q.correctIndex).length;

  return (
    <ToolLayout
      title="Knowledge Hub"
      fullBleed
      tabs={[
        { id: "rag", label: "Hybrid RAG", count: documents.length },
        { id: "text", label: "Documents" },
        { id: "video", label: "YouTube" },
        { id: "flashcards", label: "Flashcards & quiz" },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onOpenHistory={() => setHistoryOpen(true)}
      historyCount={history.items.length}
      rightActions={
        <select
          value={service}
          onChange={(e) => setService(e.target.value)}
          className="h-7 bg-[#121214] border border-white/[0.08] rounded-md px-2.5 text-[12px] text-[#ededed] focus:outline-none focus:border-[#3b82f6]"
        >
          <option value="gemini">Gemini 2.0</option>
          <option value="openrouter">Meta Muse Ember (Free)</option>
          <option value="nemotron">NVIDIA Nemotron 3.5 (Free)</option>
          <option value="gemma4">Google Gemma 4 26B (Free)</option>
          <option value="ollama">Ollama</option>
        </select>
      }
    >
      {indexedBadge && (
        <div className="flex items-center gap-2 text-[12px] text-[#4cc38a] bg-[#121214] border-b border-white/[0.07] px-5 py-2 shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 stroke-[1.5] shrink-0" />
          <span className="font-mono text-[11px] tabular-nums">{indexedBadge}</span>
        </div>
      )}

      {activeTab === "rag" && (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <div className="flex-1 min-w-0 overflow-y-auto p-6 space-y-5">
            <form onSubmit={handleRagQuery} className="max-w-3xl space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 stroke-[1.5] text-[#6e6e73] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Query indexed sources..."
                    className="w-full h-9 bg-[#121214] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg pl-9 pr-3 text-[13px] text-[#ededed] placeholder-[#6e6e73] focus:outline-none"
                  />
                </div>
                <select
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="h-9 bg-[#121214] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-2.5 text-[12px] text-[#ededed] focus:outline-none max-w-[200px]"
                  title="Scope search to a specific document"
                >
                  <option value="">All sources ({documents.length})</option>
                  {documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={ragLoading || !query.trim()}
                  className="h-9 px-4 bg-[#ededed] hover:bg-white text-[#0c0c0d] font-medium rounded-lg text-[12px] disabled:opacity-40 transition-colors duration-150"
                >
                  {ragLoading ? "Searching..." : "Search"}
                </button>
              </div>
            </form>

            {ragError && <p className="text-[12px] text-[#e5484d]">{ragError}</p>}

            {answer ? (
              <div className="max-w-3xl space-y-5">
                <div className="bg-[#121214] border border-white/[0.07] rounded-lg p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-[#6e6e73]">Grounded answer</span>
                    <button
                      type="button"
                      onClick={handleCopyAnswer}
                      className="h-6 px-2 rounded bg-transparent hover:bg-white/[0.06] border border-white/[0.08] text-[11px] text-[#a1a1a6] hover:text-[#ededed] inline-flex items-center gap-1 transition-colors duration-150"
                    >
                      {copiedAnswer ? (
                        <Check className="w-3 h-3 text-[#4cc38a]" strokeWidth={1.5} />
                      ) : (
                        <Copy className="w-3 h-3" strokeWidth={1.5} />
                      )}
                      {copiedAnswer ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <div className="prose prose-invert prose-sm max-w-none text-[#ededed] leading-relaxed">
                    <ReactMarkdown>{answer}</ReactMarkdown>
                  </div>
                </div>

                {retrievalMeta && (
                  <p className="font-mono text-[11px] text-[#6e6e73] tabular-nums">
                    {retrievalMeta.vectorCandidates} vector + {retrievalMeta.keywordCandidates} keyword → {retrievalMeta.returnedChunks} fused ({retrievalMeta.embeddingProvider})
                  </p>
                )}

                {citations.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-[12px] font-medium text-[#85858b]">Citations</h3>
                    <div className="divide-y divide-white/[0.07] border border-white/[0.07] rounded-lg overflow-hidden bg-[#121214]">
                      {citations.map((c) => (
                        <div key={`${c.documentId}-${c.chunkIndex}`} className="p-3.5 text-[12px]">
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-mono text-[11px] text-[#3b82f6]">
                              [{c.index}] {c.title} · {c.sourceType}
                            </span>
                            <span className="font-mono text-[11px] text-[#6e6e73] tabular-nums">
                              RRF {c.rrfScore}
                            </span>
                          </div>
                          <p className="text-[#a1a1a6] leading-relaxed">{c.snippet}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="max-w-3xl py-16 text-[#6e6e73] text-[13px]">
                Index a PDF, note, or YouTube lecture first, then query with inline citations here.
              </div>
            )}
          </div>

          <aside className="w-full lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-white/[0.07] bg-[#0c0c0d] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between">
              <h3 className="text-[12px] font-medium text-[#ededed]">
                Indexed sources{" "}
                <span className="font-mono text-[11px] text-[#6e6e73] tabular-nums ml-1">
                  {documents.length}
                </span>
              </h3>
              <button
                type="button"
                onClick={fetchDocs}
                className="p-1 rounded text-[#85858b] hover:text-[#ededed] hover:bg-white/[0.06] transition-colors duration-150"
                title="Refresh"
              >
                <RefreshCw className="w-3.5 h-3.5 stroke-[1.5]" />
              </button>
            </div>
            {docsError && <p className="text-xs text-[#e5484d] px-4 pt-3">{docsError}</p>}
            {documents.length === 0 ? (
              <p className="text-[12px] text-[#6e6e73] leading-relaxed p-4">
                No indexed documents yet. Use Documents or YouTube to add sources.
              </p>
            ) : (
              <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
                {documents.map((doc) => {
                  const isFiltered = String(selectedDocId) === String(doc.id);
                  return (
                    <div
                      key={doc.id}
                      onClick={() => setSelectedDocId(isFiltered ? "" : doc.id)}
                      className={`px-4 py-3 flex items-start justify-between gap-2 cursor-pointer transition-colors duration-150 ${
                        isFiltered ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-[12px] font-medium text-[#ededed] truncate">
                          {doc.title}
                        </p>
                        <p className="font-mono text-[11px] text-[#6e6e73] tabular-nums mt-0.5">
                          {doc.source_type} · {doc.chunk_count} chunks
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteDoc(doc.id);
                        }}
                        className="p-1 text-[#6e6e73] hover:text-[#e5484d] transition-colors duration-150 shrink-0"
                        aria-label="Delete document"
                      >
                        <Trash2 className="w-3.5 h-3.5 stroke-[1.5]" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      )}

      {activeTab === "text" && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.07] overflow-hidden">
          <div className="p-6 overflow-y-auto space-y-4">
            <label className="flex flex-col items-center justify-center gap-2 border border-dashed border-white/[0.12] hover:border-white/[0.24] rounded-lg p-6 cursor-pointer bg-[#121214] transition-colors duration-150">
              <Upload className="w-5 h-5 stroke-[1.5] text-[#6e6e73]" />
              <span className="text-[12px] text-[#a1a1a6]">
                {docFile ? docFile.name : "Upload PDF, TXT, or Markdown"}
              </span>
              <input
                type="file"
                accept=".pdf,.txt,.md"
                className="hidden"
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
              />
            </label>

            <textarea
              rows={10}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Or paste notes or documentation..."
              className="w-full bg-[#121214] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-3.5 text-[13px] text-[#ededed] placeholder-[#6e6e73] focus:outline-none"
            />

            {textError && <p className="text-[12px] text-[#e5484d]">{textError}</p>}

            <button
              type="button"
              onClick={handleSummarizeText}
              disabled={textLoading}
              className="w-full h-9 bg-[#ededed] hover:bg-white text-[#0c0c0d] font-medium rounded-lg text-[12px] disabled:opacity-40 transition-colors duration-150"
            >
              {textLoading ? "Summarizing..." : "Summarize and index"}
            </button>
          </div>

          <div className="p-6 overflow-y-auto flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[12px] font-medium text-[#85858b]">Summary</h3>
              {textSummary && (
                <button
                  type="button"
                  onClick={() => downloadMarkdown("document-summary.md", textSummary)}
                  className="h-7 px-2.5 inline-flex items-center gap-1.5 text-[11px] text-[#a1a1a6] hover:text-[#ededed] bg-[#121214] border border-white/[0.08] rounded-md"
                >
                  <Download className="w-3 h-3 stroke-[1.5]" />
                  Export
                </button>
              )}
            </div>
            <div className="flex-1 text-[13px] text-[#ededed] leading-relaxed">
              {textSummary ? (
                <div className="prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown>{textSummary}</ReactMarkdown>
                </div>
              ) : (
                <span className="text-[#6e6e73]">Summary appears here.</span>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "video" && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.07] overflow-hidden">
          <div className="p-6 overflow-y-auto space-y-4">
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="YouTube URL"
              className="w-full h-9 bg-[#121214] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3.5 text-[13px] text-[#ededed] placeholder-[#6e6e73] focus:outline-none"
            />

            {needsManual && (
              <textarea
                rows={8}
                value={manualTranscript}
                onChange={(e) => setManualTranscript(e.target.value)}
                placeholder="Paste transcript..."
                className="w-full bg-[#121214] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-3.5 text-[13px] text-[#ededed] placeholder-[#6e6e73] focus:outline-none"
              />
            )}

            {videoError && <p className="text-[12px] text-[#e5484d]">{videoError}</p>}

            <button
              type="button"
              onClick={handleSummarizeVideo}
              disabled={videoLoading}
              className="w-full h-9 bg-[#ededed] hover:bg-white text-[#0c0c0d] font-medium rounded-lg text-[12px] disabled:opacity-40 transition-colors duration-150"
            >
              {videoLoading ? "Summarizing..." : "Summarize and index"}
            </button>
          </div>

          <div className="p-6 overflow-y-auto flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[12px] font-medium text-[#85858b]">Lecture notes</h3>
              {videoSummary && (
                <button
                  type="button"
                  onClick={() => downloadMarkdown("youtube-lecture-summary.md", videoSummary)}
                  className="h-7 px-2.5 inline-flex items-center gap-1.5 text-[11px] text-[#a1a1a6] hover:text-[#ededed] bg-[#121214] border border-white/[0.08] rounded-md"
                >
                  <Download className="w-3 h-3 stroke-[1.5]" />
                  Export
                </button>
              )}
            </div>
            <div className="flex-1 text-[13px] text-[#ededed] leading-relaxed">
              {videoSummary ? (
                <div className="prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown>{videoSummary}</ReactMarkdown>
                </div>
              ) : (
                <span className="text-[#6e6e73]">Lecture notes appear here.</span>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "flashcards" && (
        <div className="flex-1 min-h-0 overflow-y-auto p-6">
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="flex flex-wrap gap-2 items-center">
              <input
                value={fcTopic}
                onChange={(e) => setFcTopic(e.target.value)}
                placeholder="Topic filter (optional)"
                className="flex-1 min-w-[240px] h-9 bg-[#121214] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3.5 text-[13px] text-[#ededed] placeholder-[#6e6e73] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleGenerateFlashcards}
                disabled={fcLoading}
                className="h-9 px-4 bg-[#ededed] hover:bg-white text-[#0c0c0d] font-medium rounded-lg text-[12px] disabled:opacity-40 transition-colors duration-150"
              >
                {fcLoading ? "Generating..." : "Generate flashcards"}
              </button>
            </div>

            {fcError && <p className="text-[12px] text-[#e5484d]">{fcError}</p>}

            {flashcards.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12px] font-medium text-[#85858b]">
                    Active recall cards (click to flip)
                  </h3>
                  <button
                    type="button"
                    onClick={handleToggleFlipAll}
                    className="h-7 px-2.5 rounded-md bg-[#121214] hover:bg-[#1a1a1d] border border-white/[0.08] text-xs text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150"
                  >
                    {flashcards.every((fc) => flippedIds[fc.id]) ? "Show all prompts" : "Reveal all answers"}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {flashcards.map((fc) => {
                    const flipped = Boolean(flippedIds[fc.id]);
                    return (
                      <div
                        key={fc.id}
                        onClick={() =>
                          setFlippedIds((prev) => ({ ...prev, [fc.id]: !prev[fc.id] }))
                        }
                        className={`min-h-[156px] rounded-lg border p-4 cursor-pointer flex flex-col justify-between transition-colors duration-150 ${
                          flipped
                            ? "bg-[#1a1a1d] border-[#3b82f6]/50"
                            : "bg-[#121214] border-white/[0.07] hover:border-white/[0.16]"
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[11px] text-[#6e6e73]">
                          <span>{fc.tag}</span>
                          <span>{flipped ? "Answer" : "Prompt"}</span>
                        </div>
                        <p className="text-[13px] text-[#ededed] leading-relaxed my-3">
                          {flipped ? fc.back : fc.front}
                        </p>
                        <p className="text-[11px] text-[#6e6e73]">
                          {flipped ? "Show prompt" : "Reveal answer"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {quiz.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12px] font-medium text-[#85858b]">Knowledge check</h3>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs tabular-nums text-[#a1a1a6]">
                      Score {correctCount}/{quiz.length}
                    </span>
                    {answeredCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setQuizAnswers({})}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-[#121214] hover:bg-[#1a1a1d] border border-white/[0.08] text-xs text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150"
                      >
                        <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
                        Reset
                      </button>
                    )}
                  </div>
                </div>
                <div className="space-y-3">
                  {quiz.map((q) => {
                    const chosen = quizAnswers[q.id];
                    const answered = chosen !== undefined;
                    return (
                      <div
                        key={q.id}
                        className="bg-[#121214] border border-white/[0.07] rounded-lg p-4 space-y-3"
                      >
                        <p className="text-[13px] font-medium text-[#ededed]">{q.question}</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(q.options || []).map((opt, idx) => {
                            const isCorrect = idx === q.correctIndex;
                            const isPicked = idx === chosen;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() =>
                                  setQuizAnswers((prev) => ({ ...prev, [q.id]: idx }))
                                }
                                className={`text-left text-[12px] px-3 py-2 rounded-md border transition-colors duration-150 ${
                                  !answered
                                    ? "bg-[#0c0c0d] border-white/[0.07] hover:border-white/[0.2] text-[#ededed]"
                                    : isCorrect
                                    ? "bg-[#0c0c0d] border-[#4cc38a] text-[#4cc38a]"
                                    : isPicked
                                    ? "bg-[#0c0c0d] border-[#e5484d] text-[#e5484d]"
                                    : "bg-[#0c0c0d] border-white/[0.05] text-[#6e6e73]"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {answered && q.explanation && (
                          <p className="text-[12px] text-[#a1a1a6] pt-1">{q.explanation}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Knowledge history"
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
