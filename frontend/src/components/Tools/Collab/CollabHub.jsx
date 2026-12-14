import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  Plus,
  Search,
  Compass,
  ArrowRight,
  Send,
  X,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { apiClient } from "../../../api";
import ToolLayout from "../shared/ToolLayout";

const CATEGORIES = ["all", "Hackathon", "Project", "Open Source", "Startup MVP"];
const ROLES = ["Frontend", "Backend", "AI/ML", "Designer", "Tech Lead", "Member"];

export default function CollabHub() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("feed");
  const [projects, setProjects] = useState([]);
  const [myTeams, setMyTeams] = useState([]);
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: "",
    pitch: "",
    category: "Hackathon",
    neededRoles: "Backend, Frontend, AI/ML",
    techStack: "React, Node.js, PostgreSQL, Gemini",
    maxMembers: 4,
    repoUrl: "",
  });

  const [joinTarget, setJoinTarget] = useState(null);
  const [joinRole, setJoinRole] = useState("Backend");
  const [joinMsg, setJoinMsg] = useState("");
  const [joining, setJoining] = useState(false);

  const loadFeed = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiClient.get("/api/collab/projects", {
        params: { category, search: search.trim() || undefined },
      });
      setProjects(res.data.projects || []);
      setMyTeams(res.data.myTeams || []);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load collaboration feed.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed();
  }, [category]);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError("");
    try {
      const res = await apiClient.post("/api/collab/projects", form);
      setShowCreate(false);
      navigate(`/tools/collab/${res.data.project.id}`);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to post project idea.");
    } finally {
      setCreating(false);
    }
  };

  const handleSendJoinRequest = async (e) => {
    e.preventDefault();
    if (!joinTarget) return;
    setJoining(true);
    setError("");
    try {
      await apiClient.post(`/api/collab/projects/${joinTarget.id}/join`, {
        requestedRole: joinRole,
        message: joinMsg,
      });
      setJoinTarget(null);
      setJoinMsg("");
      await loadFeed();
    } catch (err) {
      setError(err.response?.data?.error || "Could not send join request.");
    } finally {
      setJoining(false);
    }
  };

  return (
    <ToolLayout
      title="TeamSpace"
      tabs={[
        { id: "feed", label: "Explore ideas", count: projects.length },
        { id: "teams", label: "My teams", count: myTeams.length },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      rightActions={
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 h-7 px-3 rounded-md bg-[#ededed] hover:bg-white text-[#0c0c0d] text-[12px] font-medium transition-colors duration-150"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
          Post idea
        </button>
      }
    >
      {activeTab === "feed" && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#6e6e73] absolute left-3 top-1/2 -translate-y-1/2"
              strokeWidth={1.5}
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadFeed()}
              placeholder="Search stack, role, or idea..."
              className="h-8 bg-[#121214] border border-white/[0.08] focus:border-[#3b82f6] rounded-md pl-8 pr-3 text-xs text-[#ededed] placeholder-[#6e6e73] focus:outline-none transition-colors duration-150"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`h-7 px-2.5 rounded-md text-xs font-medium capitalize transition-colors duration-150 ${
                  category === c
                    ? "bg-[#232325] text-[#ededed] border border-white/[0.14]"
                    : "bg-transparent text-[#85858b] border border-white/[0.07] hover:text-[#ededed]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="bg-[#19191b] border border-[#e5484d]/30 text-[#e5484d] rounded-lg px-4 py-3 text-xs">
          {error}
        </div>
      )}

      {activeTab === "feed" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {loading ? (
            <p className="text-sm text-[#85858b] col-span-2 text-center py-12">
              Loading project ideas...
            </p>
          ) : projects.length === 0 ? (
            <div className="col-span-2 bg-[#19191b] border border-white/[0.08] rounded-xl p-12 text-center space-y-3">
              <p className="text-sm text-[#a1a1a6]">No project ideas match your filter yet.</p>
              <button
                onClick={() => setShowCreate(true)}
                className="h-8 px-3.5 rounded-lg bg-[#ededed] hover:bg-white text-xs font-medium text-[#141415] transition-colors duration-150"
              >
                Post the first idea
              </button>
            </div>
          ) : (
            projects.map((p) => (
              <div
                key={p.id}
                className="bg-[#19191b] border border-white/[0.08] hover:border-white/[0.16] rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors duration-150"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[#0f0f10] border border-white/[0.08] text-[#a1a1a6]">
                      {p.category}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#85858b] inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" strokeWidth={1.5} />
                      {p.memberCount}/{p.max_members}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-medium text-[#ededed]">{p.title}</h3>
                    <p className="text-xs text-[#85858b] mt-1 leading-relaxed">{p.pitch}</p>
                  </div>

                  {p.needed_roles?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-[#85858b] mr-0.5">Looking for:</span>
                      {p.needed_roles.map((r) => (
                        <span
                          key={r}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-[#4cc38a]/10 border border-[#4cc38a]/25 text-[#4cc38a]"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  )}

                  {p.tech_stack?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {p.tech_stack.map((t) => (
                        <span
                          key={t}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-[#0f0f10] border border-white/[0.06] text-[#a1a1a6]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
                  <span className="text-[11px] text-[#85858b]">
                    Posted by <span className="text-[#ededed] font-medium">{p.owner_name}</span>
                  </span>

                  {p.isMember ? (
                    <button
                      onClick={() => navigate(`/tools/collab/${p.id}`)}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors duration-150"
                    >
                      Open workspace
                      {p.pendingRequestsCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#141415] text-[#ededed] text-[10px] font-mono tabular-nums">
                          {p.pendingRequestsCount}
                        </span>
                      )}
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  ) : p.myRequestStatus === "pending" ? (
                    <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0f0f10] border border-[#e5a84b]/30 text-[#e5a84b] text-xs font-medium">
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Request pending
                    </span>
                  ) : (
                    <button
                      onClick={() => {
                        setJoinTarget(p);
                        setJoinRole(p.needed_roles?.[0] || "Backend");
                      }}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#232325] hover:bg-white/[0.1] border border-white/[0.08] text-[#ededed] text-xs font-medium transition-colors duration-150"
                    >
                      <Send className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
                      Request to join
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "teams" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myTeams.length === 0 ? (
            <div className="col-span-2 bg-[#19191b] border border-white/[0.08] rounded-xl p-12 text-center space-y-3">
              <p className="text-sm text-[#85858b]">
                You have not joined or created a team yet. Post an idea or request to join a hackathon team.
              </p>
              <button
                onClick={() => setShowCreate(true)}
                className="h-8 px-3.5 rounded-lg bg-[#ededed] hover:bg-white text-xs font-medium text-[#141415] transition-colors duration-150"
              >
                Post your project idea
              </button>
            </div>
          ) : (
            myTeams.map((t) => (
              <div
                key={t.id}
                onClick={() => navigate(`/tools/collab/${t.id}`)}
                className="bg-[#19191b] border border-white/[0.08] hover:border-white/[0.16] rounded-xl p-5 cursor-pointer flex items-center justify-between gap-4 transition-colors duration-150"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#4cc38a]" strokeWidth={1.5} />
                    <h3 className="text-sm font-medium text-[#ededed]">{t.title}</h3>
                  </div>
                  <p className="text-xs text-[#85858b]">
                    {t.category} · Role: <span className="text-[#ededed]">{t.role}</span> ·{" "}
                    {t.memberCount} member(s)
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#85858b]" strokeWidth={1.5} />
              </div>
            ))
          )}
        </div>
      )}

      {showCreate && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCreate(false)}
        >
          <form
            onSubmit={handleCreateProject}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#141415] border border-white/[0.1] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-[#ededed]">
                Post a project or hackathon idea
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 rounded-md text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors duration-150"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Project title (e.g., AI Study Copilot for Hackathons)"
              className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
            />
            <textarea
              required
              rows={3}
              value={form.pitch}
              onChange={(e) => setForm({ ...form, pitch: e.target.value })}
              placeholder="Describe the idea in 1–2 concise sentences..."
              className="w-full bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none"
              >
                {CATEGORIES.filter((c) => c !== "all").map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={2}
                max={12}
                value={form.maxMembers}
                onChange={(e) => setForm({ ...form, maxMembers: e.target.value })}
                placeholder="Max team size"
                className="h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none"
              />
            </div>
            <input
              value={form.neededRoles}
              onChange={(e) => setForm({ ...form, neededRoles: e.target.value })}
              placeholder="Roles needed (comma-separated, e.g. Backend, Frontend, AI/ML)"
              className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
            />
            <input
              value={form.techStack}
              onChange={(e) => setForm({ ...form, techStack: e.target.value })}
              placeholder="Tech stack (comma-separated, e.g. React, Node.js, pgvector)"
              className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
            />
            <button
              type="submit"
              disabled={creating}
              className="w-full h-9 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-40 text-[#141415] text-xs font-medium transition-colors duration-150"
            >
              {creating ? "Creating team workspace..." : "Create idea & open workspace"}
            </button>
          </form>
        </div>
      )}

      {joinTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setJoinTarget(null)}
        >
          <form
            onSubmit={handleSendJoinRequest}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#141415] border border-white/[0.1] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-[#ededed]">
                Request to join: {joinTarget.title}
              </h2>
              <button
                type="button"
                onClick={() => setJoinTarget(null)}
                className="p-1 rounded-md text-[#85858b] hover:text-[#ededed] hover:bg-[#232325] transition-colors duration-150"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <p className="text-xs text-[#85858b] leading-relaxed">
              Your developer profile (GitHub, Blind 75 streak, badges, and skills) is shared with the project owner automatically.
            </p>
            <select
              value={joinRole}
              onChange={(e) => setJoinRole(e.target.value)}
              className="w-full h-9 bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg px-3 text-xs text-[#ededed] focus:outline-none"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <textarea
              rows={3}
              value={joinMsg}
              onChange={(e) => setJoinMsg(e.target.value)}
              placeholder="Briefly note how you would like to contribute..."
              className="w-full bg-[#0f0f10] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg p-3 text-xs text-[#ededed] placeholder-[#55555c] focus:outline-none"
            />
            <button
              type="submit"
              disabled={joining}
              className="w-full h-9 rounded-lg bg-[#ededed] hover:bg-white disabled:opacity-40 text-[#141415] text-xs font-medium transition-colors duration-150"
            >
              {joining ? "Sending request..." : "Send join request"}
            </button>
          </form>
        </div>
      )}
    </ToolLayout>
  );
}
