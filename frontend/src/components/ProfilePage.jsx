import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  Save,
  Trash2,
  Zap,
  CheckCircle2,
  XCircle,
  ExternalLink,
  LogOut,
  User,
  TrendingUp,
  BookOpen,
  Clock,
  Edit3,
  Trophy,
  Github,
  Code2,
  GraduationCap,
} from "lucide-react";
import { apiClient } from "../api";
import { useAuth } from "../store/auth";
import ToolLayout from "./Tools/shared/ToolLayout";
import StreakAndBadgesBar from "./Tools/InterviewPrep/StreakAndBadgesBar";

const PROFILE_STORAGE_KEY = "student_ai_hub_profile_meta";

function loadSavedMeta() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    targetRole: "AI / Software Engineer (SDE-1)",
    targetCompany: "Google / Amazon / Product Startups",
    college: "B.E. Computer Science & Engineering",
    graduationYear: "2026",
    github: "",
    leetcode: "",
    bio: "Building Applied-AI systems, practicing Blind 75 DSA, and designing scalable architectures.",
  };
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);

  const initialTab = searchParams.get("tab") === "keys" ? "keys" : "overview";
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    const t = searchParams.get("tab") === "keys" ? "keys" : "overview";
    setActiveTab(t);
  }, [searchParams]);

  const [profileMeta, setProfileMeta] = useState(loadSavedMeta);
  const [editingBio, setEditingBio] = useState(false);
  const [profileSavedToast, setProfileSavedToast] = useState("");

  const [streak, setStreak] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [myTeams, setMyTeams] = useState([]);
  const [docCount, setDocCount] = useState(0);
  const [historyCount, setHistoryCount] = useState(0);

  const [providers, setProviders] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [showKey, setShowKey] = useState({});
  const [saving, setSaving] = useState({});
  const [testing, setTesting] = useState({});
  const [testResults, setTestResults] = useState({});
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [keysRes, streakRes, analyticsRes, docsRes, histRes, profRes, collabRes] =
        await Promise.allSettled([
          apiClient.get("/api/keys"),
          apiClient.get("/api/interview/streak"),
          apiClient.get("/api/interview/analytics"),
          apiClient.get("/api/rag/documents"),
          apiClient.get("/api/history", { params: { limit: 50 } }),
          apiClient.get("/api/profile/me"),
          apiClient.get("/api/collab/projects"),
        ]);

      if (profRes.status === "fulfilled" && profRes.value.data?.profile) {
        const p = profRes.value.data.profile;
        setProfileMeta((prev) => ({
          ...prev,
          targetRole: p.headline || prev.targetRole,
          college: p.college || prev.college,
          graduationYear: p.graduation_year || prev.graduationYear,
          github: p.github_url || prev.github,
          leetcode: p.leetcode_username || prev.leetcode,
          bio: p.bio || prev.bio,
          experienceLevel: p.experience_level || prev.experienceLevel || "Intermediate",
          skills: Array.isArray(p.skills)
            ? p.skills.join(", ")
            : prev.skills || "React, Node.js, PostgreSQL, Python",
        }));
      }
      if (collabRes.status === "fulfilled") {
        setMyTeams(collabRes.value.data.myTeams || []);
      }

      if (keysRes.status === "fulfilled") {
        const list = keysRes.value.data.keys || [];
        setProviders(list);
        const initialDrafts = {};
        for (const item of list) {
          initialDrafts[item.provider] = {
            apiKey: "",
            modelOverride: item.modelOverride || "",
          };
        }
        setDrafts(initialDrafts);
      }
      if (streakRes.status === "fulfilled") setStreak(streakRes.value.data);
      if (analyticsRes.status === "fulfilled") setAnalytics(analyticsRes.value.data);
      if (docsRes.status === "fulfilled") {
        setDocCount((docsRes.value.data.documents || []).length);
      }
      if (histRes.status === "fulfilled") {
        setHistoryCount((histRes.value.data.items || []).length);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveProfileMeta = async (e) => {
    e.preventDefault();
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profileMeta));
      await apiClient.put("/api/profile/me", {
        headline: profileMeta.targetRole,
        bio: profileMeta.bio,
        experience_level: profileMeta.experienceLevel || "Intermediate",
        skills: profileMeta.skills || "React, Node.js, PostgreSQL",
        github_url: profileMeta.github,
        leetcode_username: profileMeta.leetcode,
        college: profileMeta.college,
        graduation_year: profileMeta.graduationYear,
      });
      setEditingBio(false);
      setProfileSavedToast("Profile synced and visible to TeamSpace project owners.");
      setTimeout(() => setProfileSavedToast(""), 3000);
    } catch {
      setEditingBio(false);
    }
  };

  const updateDraft = (provider, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [provider]: { ...(prev[provider] || {}), [field]: value },
    }));
  };

  const handleSaveKey = async (provider) => {
    const draft = drafts[provider] || {};
    if (!draft.apiKey?.trim()) {
      setTestResults((prev) => ({
        ...prev,
        [provider]: { ok: false, error: "Enter an API key (or Ollama URL) before saving." },
      }));
      return;
    }

    setSaving((p) => ({ ...p, [provider]: true }));
    setStatusMsg("");
    try {
      await apiClient.put(`/api/keys/${provider}`, {
        apiKey: draft.apiKey.trim(),
        modelOverride: draft.modelOverride?.trim() || "",
      });
      setStatusMsg(`Saved encrypted ${provider} configuration.`);
      setTestResults((prev) => ({ ...prev, [provider]: null }));
      await loadAll();
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [provider]: {
          ok: false,
          error: err.response?.data?.error || "Failed to save key.",
        },
      }));
    } finally {
      setSaving((p) => ({ ...p, [provider]: false }));
    }
  };

  const handleDeleteKey = async (provider) => {
    setSaving((p) => ({ ...p, [provider]: true }));
    try {
      await apiClient.delete(`/api/keys/${provider}`);
      setTestResults((prev) => ({ ...prev, [provider]: null }));
      setStatusMsg(`Removed your ${provider} key.`);
      await loadAll();
    } catch (err) {
      console.error("Delete key error:", err);
    } finally {
      setSaving((p) => ({ ...p, [provider]: false }));
    }
  };

  const handleTestKey = async (provider) => {
    const draft = drafts[provider] || {};
    setTesting((p) => ({ ...p, [provider]: true }));
    setTestResults((prev) => ({ ...prev, [provider]: null }));
    try {
      const res = await apiClient.post(`/api/keys/${provider}/test`, {
        apiKey: draft.apiKey?.trim() || undefined,
        modelOverride: draft.modelOverride?.trim() || undefined,
      });
      setTestResults((prev) => ({ ...prev, [provider]: res.data }));
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [provider]: {
          ok: false,
          error: err.response?.data?.error || err.message,
        },
      }));
    } finally {
      setTesting((p) => ({ ...p, [provider]: false }));
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const initials = (user?.name || "S")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const configuredKeyCount = providers.filter((p) => p.configured).length;

  return (
    <ToolLayout
      title="Profile & Settings"
      tabs={[
        { id: "overview", label: "Profile & streak" },
        { id: "keys", label: "API keys", count: configuredKeyCount },
      ]}
      activeTab={activeTab}
      onTabChange={(t) => {
        setActiveTab(t);
        setSearchParams(t === "keys" ? { tab: "keys" } : {});
      }}
      rightActions={
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[12px] font-medium bg-transparent hover:bg-[#e5484d]/15 border border-white/[0.08] hover:border-[#e5484d]/30 text-[#a1a1a6] hover:text-[#e5484d] transition-colors duration-150"
        >
          <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
          Sign out
        </button>
      }
    >
      {activeTab === "overview" && (
        <div className="space-y-5">
          {profileSavedToast && (
            <div className="text-xs text-[#4cc38a] bg-[#19191b] border border-[#4cc38a]/30 rounded-lg px-4 py-2.5">
              {profileSavedToast}
            </div>
          )}

          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-xl bg-[#232325] border border-white/[0.12] flex items-center justify-center text-lg font-medium text-[#ededed] shrink-0">
                  {initials}
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-medium text-[#ededed]">
                    {user?.name || "Student User"}
                  </h2>
                  <p className="text-xs text-[#85858b]">{user?.email || "Authenticated session"}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    <span className="px-2 py-0.5 rounded-md bg-[#0f0f10] border border-white/[0.08] text-[#ededed]">
                      {profileMeta.targetRole}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#85858b]">
                      <GraduationCap className="w-3.5 h-3.5" strokeWidth={1.5} />
                      {profileMeta.college} ({profileMeta.graduationYear})
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setEditingBio((v) => !v)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[#ededed] transition-colors duration-150"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                {editingBio ? "Cancel" : "Edit details"}
              </button>
            </div>

            {!editingBio ? (
              <div className="space-y-3 pt-3 border-t border-white/[0.06]">
                <p className="text-sm text-[#a1a1a6] leading-relaxed">{profileMeta.bio}</p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#85858b]">
                  <span>
                    <span className="text-[#ededed] font-medium">Target companies:</span>{" "}
                    {profileMeta.targetCompany}
                  </span>
                  {profileMeta.github && (
                    <a
                      href={
                        profileMeta.github.startsWith("http")
                          ? profileMeta.github
                          : `https://github.com/${profileMeta.github}`
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#3b82f6] hover:text-[#60a5fa]"
                    >
                      <Github className="w-3.5 h-3.5" strokeWidth={1.5} />
                      GitHub
                    </a>
                  )}
                  {profileMeta.leetcode && (
                    <a
                      href={
                        profileMeta.leetcode.startsWith("http")
                          ? profileMeta.leetcode
                          : `https://leetcode.com/u/${profileMeta.leetcode}`
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#a1a1a6] hover:text-[#ededed]"
                    >
                      <Code2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      LeetCode
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSaveProfileMeta}
                className="pt-4 border-t border-white/[0.06] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={profileMeta.targetRole}
                    onChange={(e) =>
                      setProfileMeta({ ...profileMeta, targetRole: e.target.value })
                    }
                    placeholder="Target role (e.g. AI Engineer / SDE-1)"
                    className="h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none"
                  />
                  <input
                    value={profileMeta.targetCompany}
                    onChange={(e) =>
                      setProfileMeta({ ...profileMeta, targetCompany: e.target.value })
                    }
                    placeholder="Target companies"
                    className="h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none"
                  />
                  <input
                    value={profileMeta.college}
                    onChange={(e) =>
                      setProfileMeta({ ...profileMeta, college: e.target.value })
                    }
                    placeholder="College / degree"
                    className="h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none"
                  />
                  <input
                    value={profileMeta.graduationYear}
                    onChange={(e) =>
                      setProfileMeta({ ...profileMeta, graduationYear: e.target.value })
                    }
                    placeholder="Graduation year (e.g. 2026)"
                    className="h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none"
                  />
                  <input
                    value={profileMeta.github}
                    onChange={(e) =>
                      setProfileMeta({ ...profileMeta, github: e.target.value })
                    }
                    placeholder="GitHub username or URL"
                    className="h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none"
                  />
                  <input
                    value={profileMeta.leetcode}
                    onChange={(e) =>
                      setProfileMeta({ ...profileMeta, leetcode: e.target.value })
                    }
                    placeholder="LeetCode username or URL"
                    className="h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  value={profileMeta.bio}
                  onChange={(e) => setProfileMeta({ ...profileMeta, bio: e.target.value })}
                  placeholder="Short bio / career focus..."
                  className="w-full bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-3 text-xs text-[#ededed] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#ededed] hover:bg-white text-xs font-medium text-[#141415] transition-colors duration-150"
                >
                  <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Save profile
                </button>
              </form>
            )}
          </div>

          <StreakAndBadgesBar streak={streak} />

          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-[#ededed] tabular-nums">
                Collaborated projects &amp; teams ({myTeams.length})
              </h3>
              <button
                onClick={() => navigate("/tools/collab")}
                className="text-xs text-[#3b82f6] hover:text-[#60a5fa] transition-colors duration-150"
              >
                Explore TeamSpace →
              </button>
            </div>
            {myTeams.length === 0 ? (
              <p className="text-xs text-[#85858b]">
                Join or launch a project in TeamSpace. Collaborated teams appear here automatically.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {myTeams.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => navigate(`/tools/collab/${t.id}`)}
                    className="bg-[#0f0f10] hover:bg-[#232325] border border-white/[0.08] rounded-lg p-3.5 cursor-pointer transition-colors duration-150"
                  >
                    <p className="text-xs font-medium text-[#ededed]">{t.title}</p>
                    <p className="text-[11px] text-[#85858b] mt-0.5">
                      {t.category} · Role: <span className="text-[#ededed]">{t.role}</span> ·{" "}
                      {t.memberCount} member(s)
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
              <p className="text-xs text-[#85858b] flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                Interview readiness
              </p>
              <p className="text-2xl font-medium tracking-tight text-[#ededed] tabular-nums mt-1.5">
                {analytics?.currentReadiness || 0}
                <span className="text-xs font-normal text-[#85858b]"> / 100</span>
              </p>
              <p className="text-[11px] font-mono tabular-nums text-[#85858b] mt-1">
                {analytics?.totalInterviews || 0} rounds · {analytics?.passRate || 0}% pass
              </p>
            </div>

            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
              <p className="text-xs text-[#85858b] flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
                Checkpoints passed
              </p>
              <p className="text-2xl font-medium tracking-tight text-[#4cc38a] tabular-nums mt-1.5">
                {analytics?.passedModules || 0}
                <span className="text-xs font-normal text-[#85858b]">
                  {" "}
                  / {analytics?.totalModules || 10}
                </span>
              </p>
              <button
                onClick={() => navigate("/tools/interview-prep")}
                className="text-[11px] text-[#3b82f6] hover:text-[#60a5fa] mt-1"
              >
                Open Interview Studio →
              </button>
            </div>

            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
              <p className="text-xs text-[#85858b] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                RAG knowledge base
              </p>
              <p className="text-2xl font-medium tracking-tight text-[#ededed] tabular-nums mt-1.5">
                {docCount}
                <span className="text-xs font-normal text-[#85858b]"> docs</span>
              </p>
              <button
                onClick={() => navigate("/tools/knowledge-hub")}
                className="text-[11px] text-[#3b82f6] hover:text-[#60a5fa] mt-1"
              >
                Open Knowledge Hub →
              </button>
            </div>

            <div className="bg-[#19191b] border border-white/[0.08] rounded-xl p-4">
              <p className="text-xs text-[#85858b] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                Saved AI sessions
              </p>
              <p className="text-2xl font-medium tracking-tight text-[#ededed] tabular-nums mt-1.5">
                {historyCount}
              </p>
              <button
                onClick={() => setActiveTab("keys")}
                className="text-[11px] text-[#3b82f6] hover:text-[#60a5fa] mt-1"
              >
                Manage {configuredKeyCount} API keys →
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === "keys" && (
        <div className="space-y-4">
          <div className="bg-[#19191b] border border-white/[0.08] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-xs text-[#a1a1a6]">
              <ShieldCheck className="w-4 h-4 text-[#4cc38a] shrink-0" strokeWidth={1.5} />
              All API keys are encrypted server-side with AES-256-GCM and never returned in plaintext.
            </div>
          </div>

          {statusMsg && (
            <div className="text-xs text-[#4cc38a] bg-[#19191b] border border-[#4cc38a]/30 rounded-lg px-4 py-2.5">
              {statusMsg}
            </div>
          )}

          {loading ? (
            <div className="text-center py-12 text-sm text-[#85858b]">
              Loading provider settings...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {providers.map((item) => {
                const draft = drafts[item.provider] || { apiKey: "", modelOverride: "" };
                const test = testResults[item.provider];
                const isOllama = item.provider === "ollama";

                return (
                  <div
                    key={item.provider}
                    className="bg-[#19191b] border border-white/[0.08] rounded-xl p-5 space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <KeyRound className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
                            <h3 className="text-sm font-medium text-[#ededed]">{item.label}</h3>
                          </div>
                          <a
                            href={item.docsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-[#3b82f6] hover:text-[#60a5fa] mt-0.5"
                          >
                            Get key / docs <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                          </a>
                        </div>

                        <span
                          className={`text-[11px] font-mono px-2 py-0.5 rounded-md border ${
                            item.source === "user"
                              ? "bg-[#4cc38a]/10 text-[#4cc38a] border-[#4cc38a]/25"
                              : item.source === "server"
                              ? "bg-[#3b82f6]/10 text-[#93c5fd] border-[#3b82f6]/25"
                              : "bg-[#0f0f10] text-[#85858b] border-white/[0.06]"
                          }`}
                        >
                          {item.source === "user"
                            ? `Your key (${item.keyHint})`
                            : item.source === "server"
                            ? "Server default"
                            : "Not configured"}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-[#85858b]">
                          {isOllama ? "Ollama host URL" : "API key"}
                        </label>
                        <div className="relative">
                          <input
                            type={isOllama || showKey[item.provider] ? "text" : "password"}
                            value={draft.apiKey}
                            onChange={(e) =>
                              updateDraft(item.provider, "apiKey", e.target.value)
                            }
                            placeholder={
                              item.keyHint
                                ? `Saved (${item.keyHint}) — enter new to replace`
                                : item.placeholder
                            }
                            className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg pl-3 pr-9 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none font-mono"
                          />
                          {!isOllama && (
                            <button
                              type="button"
                              onClick={() =>
                                setShowKey((p) => ({
                                  ...p,
                                  [item.provider]: !p[item.provider],
                                }))
                              }
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85858b] hover:text-[#ededed]"
                              aria-label="Toggle visibility"
                            >
                              {showKey[item.provider] ? (
                                <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
                              ) : (
                                <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-[#85858b]">
                          Model override{" "}
                          <span className="text-[#55555c] font-mono">
                            ({item.defaultModel})
                          </span>
                        </label>
                        <input
                          type="text"
                          value={draft.modelOverride}
                          onChange={(e) =>
                            updateDraft(item.provider, "modelOverride", e.target.value)
                          }
                          placeholder={item.defaultModel}
                          className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none font-mono"
                        />
                      </div>

                      {test && (
                        <div
                          className={`text-xs rounded-lg p-3 border flex items-start gap-2 bg-[#0f0f10] ${
                            test.ok
                              ? "border-[#4cc38a]/30 text-[#4cc38a]"
                              : "border-[#e5484d]/30 text-[#e5484d]"
                          }`}
                        >
                          {test.ok ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                          ) : (
                            <XCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                          )}
                          <div className="min-w-0">
                            {test.ok ? (
                              <p className="tabular-nums">
                                Connected to <span className="font-mono">{test.model}</span> in{" "}
                                <span className="font-mono">{test.latencyMs}ms</span> — reply:
                                &ldquo;{test.reply}&rdquo;
                              </p>
                            ) : (
                              <p className="break-words">{test.error}</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.06]">
                      <button
                        onClick={() => handleSaveKey(item.provider)}
                        disabled={saving[item.provider]}
                        className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-xs font-medium bg-[#ededed] hover:bg-white text-[#141415] disabled:opacity-40 transition-colors duration-150"
                      >
                        <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
                        {saving[item.provider] ? "Saving..." : "Save key"}
                      </button>

                      <button
                        onClick={() => handleTestKey(item.provider)}
                        disabled={testing[item.provider]}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[#ededed] disabled:opacity-40 transition-colors duration-150"
                      >
                        <Zap className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                        {testing[item.provider] ? "Testing..." : "Test connection"}
                      </button>

                      {item.source === "user" && (
                        <button
                          onClick={() => handleDeleteKey(item.provider)}
                          disabled={saving[item.provider]}
                          className="ml-auto inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs text-[#85858b] hover:text-[#e5484d] hover:bg-[#e5484d]/10 transition-colors duration-150"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </ToolLayout>
  );
}
