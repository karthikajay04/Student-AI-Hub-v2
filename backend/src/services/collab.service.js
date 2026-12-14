// src/services/collab.service.js
const EventEmitter = require("events");
const aiGateway = require("./aiGateway.service");
const { generateStructuredJSON } = require("../utils/structuredOutput");
const { getPublicDeveloperCard } = require("./profile.service");

// Native SSE Pub/Sub Bus (zero external deps; drop-in replaceable with Redis Pub/Sub at multi-node scale)
const channelBus = new EventEmitter();
channelBus.setMaxListeners(200);

const VALID_ROLES = ["Owner", "Tech Lead", "Frontend", "Backend", "AI/ML", "Designer", "Member"];
const VALID_STATUSES = ["todo", "in_progress", "review", "done"];
const LEAD_ROLES = new Set(["Owner", "Tech Lead"]);

// In-memory store with 2 realistic seeded Hackathon/Project posts for instant zero-setup usability
let seq = 100;
const nextId = () => ++seq;

const store = {
  projects: new Map(),
  members: new Map(),      // projectId -> Array<member>
  requests: new Map(),     // projectId -> Array<request>
  channels: new Map(),     // projectId -> Array<channel>
  messages: new Map(),     // channelId -> Array<message>
  tasks: new Map(),        // projectId -> Array<task>
  docs: new Map(),         // projectId -> Array<doc>
};

function seedDemoProjects() {
  if (store.projects.size > 0) return;

  const p1Id = 1;
  store.projects.set(p1Id, {
    id: p1Id,
    owner_id: 900001,
    owner_name: "Aarav Sharma",
    title: "PR-Guardian AI — Autonomous GitHub PR Reviewer",
    pitch:
      "Building an AST-aware GitHub App for Smart India Hackathon that detects IDOR/SQLi vulnerabilities and draws live PR architecture diffs.",
    category: "Hackathon",
    needed_roles: ["Backend", "AI/ML", "Frontend"],
    tech_stack: ["Node.js", "React", "PostgreSQL", "Tree-sitter", "Gemini"],
    max_members: 4,
    repo_url: "https://github.com/student-ai-hub/pr-guardian-demo",
    status: "recruiting",
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  });
  store.members.set(p1Id, [
    { id: 1, project_id: p1Id, user_id: 900001, user_name: "Aarav Sharma", role: "Owner", joined_at: new Date().toISOString() },
  ]);
  store.requests.set(p1Id, []);
  store.channels.set(p1Id, [
    { id: 11, project_id: p1Id, name: "general", description: "Team coordination & hackathon updates" },
    { id: 12, project_id: p1Id, name: "architecture", description: "AST parser, webhooks & LLM prompts" },
  ]);
  store.messages.set(11, [
    {
      id: 101,
      channel_id: 11,
      sender_id: 900001,
      sender_name: "Aarav Sharma",
      content: "Welcome to PR-Guardian! Looking for Backend + AI/ML teammates for this weekend's hackathon.",
      is_ai: false,
      created_at: new Date().toISOString(),
    },
  ]);
  store.messages.set(12, []);
  store.tasks.set(p1Id, [
    { id: 201, project_id: p1Id, title: "Setup GitHub App Webhook receiver & HMAC verification", description: "Verify X-Hub-Signature-256", status: "in_progress", priority: "high", assignee_id: 900001, assignee_name: "Aarav Sharma", due_date: "Day 1" },
    { id: 202, project_id: p1Id, title: "Build AST diff impact extractor", description: "Parse changed functions", status: "todo", priority: "high", assignee_id: null, assignee_name: "Unassigned", due_date: "Day 2" },
  ]);
  store.docs.set(p1Id, [
    {
      id: 301,
      project_id: p1Id,
      title: "Architecture Blueprint",
      icon: "🏗️",
      content: "# PR-Guardian Architecture\n\n## Goal\nAutomatically review GitHub PRs for security bugs (IDOR, SQLi) and post inline Mermaid impact diagrams.\n\n## Stack\n- Express + BullMQ Worker\n- Tree-sitter AST Parser\n- Multi-LLM Failover Gateway",
      updated_by: "Aarav Sharma",
      updated_at: new Date().toISOString(),
    },
  ]);

  const p2Id = 2;
  store.projects.set(p2Id, {
    id: p2Id,
    owner_id: 900002,
    owner_name: "Priya Nair",
    title: "MedScribe Local — Offline Voice Clinical Notes",
    pitch:
      "Privacy-first local Ollama + Whisper web app that converts doctor-patient consultations into structured FHIR notes with zero cloud data leakage.",
    category: "Open Source",
    needed_roles: ["Frontend", "AI/ML", "Designer"],
    tech_stack: ["React", "Python", "Ollama", "Whisper", "Tailwind"],
    max_members: 5,
    repo_url: "",
    status: "recruiting",
    created_at: new Date(Date.now() - 86400000).toISOString(),
  });
  store.members.set(p2Id, [
    { id: 2, project_id: p2Id, user_id: 900002, user_name: "Priya Nair", role: "Owner", joined_at: new Date().toISOString() },
  ]);
  store.requests.set(p2Id, []);
  store.channels.set(p2Id, [
    { id: 21, project_id: p2Id, name: "general", description: "General discussion" },
  ]);
  store.messages.set(21, []);
  store.tasks.set(p2Id, []);
  store.docs.set(p2Id, [
    {
      id: 302,
      project_id: p2Id,
      title: "Product Spec",
      icon: "📄",
      content: "# MedScribe Local\n\n100% offline voice-to-clinical-note pipeline using local Ollama models.",
      updated_by: "Priya Nair",
      updated_at: new Date().toISOString(),
    },
  ]);
}

seedDemoProjects();

/**
 * Deterministic Teammate Match Score (0-100%) comparing applicant profile vs project stack/roles.
 */
function computeTeammateMatchScore(card, project) {
  const userSkills = (card?.skills || []).map((s) => s.toLowerCase());
  const targetStack = (project?.tech_stack || []).map((s) => s.toLowerCase());
  const matchedSkills = targetStack.filter((t) =>
    userSkills.some((u) => u.includes(t) || t.includes(u))
  );

  const stackRatio = targetStack.length ? matchedSkills.length / targetStack.length : 0.5;
  const expBonus =
    card?.experienceLevel === "Advanced" ? 20 : card?.experienceLevel === "Intermediate" ? 13 : 7;
  const badgeBonus = Math.min(15, (card?.codingStats?.earnedBadges?.length || 0) * 4);
  const score = Math.min(99, Math.max(35, Math.round(stackRatio * 65 + expBonus + badgeBonus)));

  return {
    score,
    matchedSkills,
    summary:
      matchedSkills.length > 0
        ? `Matches ${matchedSkills.join(", ")} · ${card?.experienceLevel || "Intermediate"} level`
        : `${card?.experienceLevel || "Intermediate"} developer · ${card?.codingStats?.totalSolved || 0} Blind 75 verified`,
  };
}

function getMembership(projectId, userId) {
  const list = store.members.get(Number(projectId)) || [];
  return list.find((m) => String(m.user_id) === String(userId)) || null;
}

function requireMember(projectId, userId) {
  const m = getMembership(projectId, userId);
  if (!m) {
    const err = new Error("Forbidden: You are not a member of this team workspace.");
    err.status = 403;
    throw err;
  }
  return m;
}

function requireLeadOrOwner(projectId, userId) {
  const m = requireMember(projectId, userId);
  if (!LEAD_ROLES.has(m.role)) {
    const err = new Error("Forbidden: Only Team Owner or Tech Lead can perform this action.");
    err.status = 403;
    throw err;
  }
  return m;
}

// ------------------ PROJECTS & IDEA FEED ------------------
function listProjects({ userId, category = "all", search = "" }) {
  const q = String(search || "").trim().toLowerCase();
  const projects = Array.from(store.projects.values())
    .filter((p) => {
      if (category && category !== "all" && p.category !== category) return false;
      if (q) {
        const hay = `${p.title} ${p.pitch} ${(p.tech_stack || []).join(" ")} ${(p.needed_roles || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map((p) => {
      const members = store.members.get(p.id) || [];
      const reqs = store.requests.get(p.id) || [];
      const myMember = members.find((m) => String(m.user_id) === String(userId));
      const myReq = reqs.find((r) => String(r.applicant_id) === String(userId));
      return {
        ...p,
        memberCount: members.length,
        pendingRequestsCount: myMember && LEAD_ROLES.has(myMember.role)
          ? reqs.filter((r) => r.status === "pending").length
          : 0,
        isMember: Boolean(myMember),
        myRole: myMember?.role || null,
        myRequestStatus: myReq?.status || null,
      };
    });

  return projects;
}

function getUserTeams(userId) {
  const teams = [];
  for (const [projectId, members] of store.members.entries()) {
    const me = members.find((m) => String(m.user_id) === String(userId));
    if (me) {
      const p = store.projects.get(projectId);
      if (p) {
        teams.push({
          id: p.id,
          title: p.title,
          category: p.category,
          role: me.role,
          memberCount: members.length,
          status: p.status,
        });
      }
    }
  }
  return teams;
}

function createProject({
  userId,
  userName,
  title,
  pitch,
  category = "Hackathon",
  neededRoles = [],
  techStack = [],
  maxMembers = 5,
  repoUrl = "",
}) {
  if (!title || !String(title).trim() || !pitch || !String(pitch).trim()) {
    throw new Error("Project title and 1-2 line pitch are required.");
  }

  const id = nextId();
  const parseList = (v) =>
    Array.isArray(v)
      ? v.map((x) => String(x).trim()).filter(Boolean)
      : String(v || "")
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);

  const project = {
    id,
    owner_id: userId,
    owner_name: userName || "Founder",
    title: String(title).trim().slice(0, 180),
    pitch: String(pitch).trim().slice(0, 600),
    category: String(category || "Hackathon"),
    needed_roles: parseList(neededRoles).slice(0, 8),
    tech_stack: parseList(techStack).slice(0, 12),
    max_members: Math.min(Math.max(Number(maxMembers) || 5, 2), 12),
    repo_url: String(repoUrl || "").trim().slice(0, 255),
    status: "recruiting",
    created_at: new Date().toISOString(),
  };

  store.projects.set(id, project);
  store.members.set(id, [
    {
      id: nextId(),
      project_id: id,
      user_id: userId,
      user_name: userName || "Founder",
      role: "Owner",
      joined_at: new Date().toISOString(),
    },
  ]);
  store.requests.set(id, []);

  // Auto-create Discord-style starter channels
  const genId = nextId();
  const devId = nextId();
  store.channels.set(id, [
    { id: genId, project_id: id, name: "general", description: "Team discussion & announcements" },
    { id: devId, project_id: id, name: "dev-updates", description: "PRs, builds & technical decisions" },
  ]);
  store.messages.set(genId, [
    {
      id: nextId(),
      channel_id: genId,
      sender_id: userId,
      sender_name: "TeamSpace Bot",
      content: `🚀 Workspace created for **${project.title}**! Invite teammates from the Idea Feed, or type \`@ai suggest our MVP architecture\` right here.`,
      is_ai: true,
      created_at: new Date().toISOString(),
    },
  ]);
  store.messages.set(devId, []);
  store.tasks.set(id, []);

  // Auto-create starter Notion-style Architecture Doc
  store.docs.set(id, [
    {
      id: nextId(),
      project_id: id,
      title: "Project Blueprint",
      icon: "🚀",
      content: `# ${project.title}\n\n## Pitch\n${project.pitch}\n\n## Tech Stack\n${project.tech_stack.map((s) => `- ${s}`).join("\n") || "- TBD"}\n\n## Milestones\n- [ ] Core MVP\n- [ ] Demo & Pitch Deck`,
      updated_by: userName || "Owner",
      updated_at: new Date().toISOString(),
    },
  ]);

  return project;
}

// ------------------ JOIN REQUESTS & APPLICANT PROFILE REVIEW ------------------
async function requestToJoin({ projectId, userId, userName, requestedRole = "Member", message = "" }) {
  const pid = Number(projectId);
  const project = store.projects.get(pid);
  if (!project) throw new Error("Project not found.");
  if (getMembership(pid, userId)) {
    throw new Error("You are already a member of this team.");
  }

  const reqs = store.requests.get(pid) || [];
  const existing = reqs.find((r) => String(r.applicant_id) === String(userId));
  if (existing && existing.status === "pending") {
    throw new Error("You already have a pending join request for this project.");
  }

  const card = await getPublicDeveloperCard(userId, userName);
  const match = computeTeammateMatchScore(card, project);

  const reqObj = {
    id: nextId(),
    project_id: pid,
    applicant_id: userId,
    applicant_name: userName || card.name,
    requested_role: VALID_ROLES.includes(requestedRole) ? requestedRole : "Member",
    message: String(message || "").trim().slice(0, 400),
    status: "pending",
    match,
    applicantCard: card,
    created_at: new Date().toISOString(),
  };

  reqs.unshift(reqObj);
  store.requests.set(pid, reqs);
  return reqObj;
}

async function getWorkspace(projectId, userId) {
  const pid = Number(projectId);
  const project = store.projects.get(pid);
  if (!project) {
    const err = new Error("Project not found.");
    err.status = 404;
    throw err;
  }
  const me = requireMember(pid, userId);

  const members = store.members.get(pid) || [];
  const channels = store.channels.get(pid) || [];
  const tasks = store.tasks.get(pid) || [];
  const docs = store.docs.get(pid) || [];
  const rawRequests = LEAD_ROLES.has(me.role) ? store.requests.get(pid) || [] : [];

  // Hydrate fresh developer cards for pending requests
  const requests = await Promise.all(
    rawRequests.map(async (r) => {
      if (r.applicantCard) return r;
      const card = await getPublicDeveloperCard(r.applicant_id, r.applicant_name);
      return { ...r, applicantCard: card, match: computeTeammateMatchScore(card, project) };
    })
  );

  return {
    project,
    myRole: me.role,
    canManage: LEAD_ROLES.has(me.role),
    members,
    channels,
    tasks,
    docs,
    requests,
  };
}

function reviewJoinRequest({ projectId, reviewerId, requestId, decision, assignedRole }) {
  const pid = Number(projectId);
  requireLeadOrOwner(pid, reviewerId);
  const project = store.projects.get(pid);
  const reqs = store.requests.get(pid) || [];
  const reqObj = reqs.find((r) => String(r.id) === String(requestId));
  if (!reqObj) throw new Error("Join request not found.");

  const members = store.members.get(pid) || [];
  if (decision === "accept") {
    if (members.length >= project.max_members) {
      throw new Error(`Team is already at max capacity (${project.max_members} members).`);
    }
    reqObj.status = "accepted";
    if (!getMembership(pid, reqObj.applicant_id)) {
      const role = VALID_ROLES.includes(assignedRole)
        ? assignedRole
        : reqObj.requested_role || "Member";
      members.push({
        id: nextId(),
        project_id: pid,
        user_id: reqObj.applicant_id,
        user_name: reqObj.applicant_name,
        role,
        joined_at: new Date().toISOString(),
      });
      store.members.set(pid, members);
    }
  } else {
    reqObj.status = "rejected";
  }

  return { request: reqObj, members };
}

function updateMemberRole({ projectId, actorId, targetUserId, role }) {
  const pid = Number(projectId);
  requireLeadOrOwner(pid, actorId);
  if (!VALID_ROLES.includes(role)) throw new Error("Invalid role.");

  const members = store.members.get(pid) || [];
  const target = members.find((m) => String(m.user_id) === String(targetUserId));
  if (!target) throw new Error("Team member not found.");
  if (target.role === "Owner" && role !== "Owner") {
    throw new Error("Cannot demote the project Owner.");
  }
  target.role = role;
  return target;
}

// ------------------ DISCORD-STYLE CHANNELS & SSE MESSAGING ------------------
function createChannel({ projectId, userId, name, description = "" }) {
  const pid = Number(projectId);
  requireLeadOrOwner(pid, userId);
  const cleanName = String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 40);
  if (!cleanName) throw new Error("Channel name is required.");

  const channels = store.channels.get(pid) || [];
  if (channels.some((c) => c.name === cleanName)) {
    throw new Error(`Channel #${cleanName} already exists.`);
  }
  const ch = {
    id: nextId(),
    project_id: pid,
    name: cleanName,
    description: String(description || "").slice(0, 200),
  };
  channels.push(ch);
  store.channels.set(pid, channels);
  store.messages.set(ch.id, []);
  return ch;
}

function listMessages({ projectId, channelId, userId }) {
  const pid = Number(projectId);
  requireMember(pid, userId);
  const channels = store.channels.get(pid) || [];
  const ch = channels.find((c) => String(c.id) === String(channelId));
  if (!ch) throw new Error("Channel not found in this project.");
  return store.messages.get(ch.id) || [];
}

async function postMessage({ projectId, channelId, userId, userName, content, service = "gemini" }) {
  const pid = Number(projectId);
  requireMember(pid, userId);
  const channels = store.channels.get(pid) || [];
  const ch = channels.find((c) => String(c.id) === String(channelId));
  if (!ch) throw new Error("Channel not found.");

  const text = String(content || "").trim();
  if (!text) throw new Error("Message cannot be empty.");

  const msg = {
    id: nextId(),
    channel_id: ch.id,
    sender_id: userId,
    sender_name: userName || "Member",
    content: text,
    is_ai: false,
    created_at: new Date().toISOString(),
  };

  const list = store.messages.get(ch.id) || [];
  list.push(msg);
  store.messages.set(ch.id, list);
  channelBus.emit(`channel:${ch.id}`, msg);

  let aiMessage = null;

  // @ai / @ai standup Team Co-Pilot
  if (text.toLowerCase().startsWith("@ai")) {
    const project = store.projects.get(pid);
    const tasks = store.tasks.get(pid) || [];
    const recentChat = list
      .slice(-12)
      .map((m) => `${m.sender_name}: ${m.content}`)
      .join("\n");

    const isStandup = text.toLowerCase().includes("standup");
    const aiPrompt = isStandup
      ? `Generate a crisp Team Standup Digest (Completed / In Progress / Blockers & Next Steps) for "${project.title}".\n\nKANBAN TASKS:\n${JSON.stringify(
          tasks.map((t) => ({ title: t.title, status: t.status, assignee: t.assignee_name, priority: t.priority }))
        )}\n\nRECENT CHAT (#${ch.name}):\n${recentChat}`
      : `Project: ${project.title} (${project.pitch})\nChannel: #${ch.name}\nRecent Chat:\n${recentChat}\n\nTeam Request: ${text.slice(3).trim()}`;

    try {
      const res = await aiGateway.generate({
        prompt: aiPrompt,
        systemPrompt:
          "You are the TeamSpace AI Co-Pilot inside a developer hackathon/project channel. Be concise, practical, and use clean markdown bullets.",
        service,
        userId,
        endpoint: isStandup ? "collab_standup" : "collab_channel_ai",
        useCache: false,
      });

      aiMessage = {
        id: nextId(),
        channel_id: ch.id,
        sender_id: null,
        sender_name: isStandup ? "TeamSpace Standup AI" : "TeamSpace AI",
        content: res.text,
        is_ai: true,
        created_at: new Date().toISOString(),
      };
      list.push(aiMessage);
      channelBus.emit(`channel:${ch.id}`, aiMessage);
    } catch (err) {
      aiMessage = {
        id: nextId(),
        channel_id: ch.id,
        sender_id: null,
        sender_name: "TeamSpace AI",
        content: `Could not reach AI provider (${err.message}). Configure a key in Profile → API Keys.`,
        is_ai: true,
        created_at: new Date().toISOString(),
      };
      list.push(aiMessage);
      channelBus.emit(`channel:${ch.id}`, aiMessage);
    }
  }

  return { message: msg, aiMessage };
}

// ------------------ KANBAN TASK BOARD + 1-CLICK AI SPRINT PLANNER ------------------
function createTask({ projectId, userId, title, description = "", priority = "medium", assigneeId = null, dueDate = "" }) {
  const pid = Number(projectId);
  requireMember(pid, userId);
  if (!title || !String(title).trim()) throw new Error("Task title is required.");

  const members = store.members.get(pid) || [];
  const assignee = members.find((m) => String(m.user_id) === String(assigneeId));

  const task = {
    id: nextId(),
    project_id: pid,
    title: String(title).trim().slice(0, 220),
    description: String(description || "").slice(0, 500),
    status: "todo",
    priority: ["low", "medium", "high"].includes(priority) ? priority : "medium",
    assignee_id: assignee ? assignee.user_id : null,
    assignee_name: assignee ? assignee.user_name : "Unassigned",
    due_date: String(dueDate || "").slice(0, 32),
    created_by: userId,
    created_at: new Date().toISOString(),
  };

  const tasks = store.tasks.get(pid) || [];
  tasks.unshift(task);
  store.tasks.set(pid, tasks);
  return task;
}

function updateTask({ projectId, userId, taskId, status, priority, assigneeId, title }) {
  const pid = Number(projectId);
  requireMember(pid, userId);
  const tasks = store.tasks.get(pid) || [];
  const task = tasks.find((t) => String(t.id) === String(taskId));
  if (!task) throw new Error("Task not found.");

  if (status && VALID_STATUSES.includes(status)) task.status = status;
  if (priority && ["low", "medium", "high"].includes(priority)) task.priority = priority;
  if (title && String(title).trim()) task.title = String(title).trim().slice(0, 220);
  if (assigneeId !== undefined) {
    const members = store.members.get(pid) || [];
    const assignee = members.find((m) => String(m.user_id) === String(assigneeId));
    task.assignee_id = assignee ? assignee.user_id : null;
    task.assignee_name = assignee ? assignee.user_name : "Unassigned";
  }

  return task;
}

function deleteTask({ projectId, userId, taskId }) {
  const pid = Number(projectId);
  requireMember(pid, userId);
  const tasks = store.tasks.get(pid) || [];
  const idx = tasks.findIndex((t) => String(t.id) === String(taskId));
  if (idx === -1) throw new Error("Task not found.");
  tasks.splice(idx, 1);
  return true;
}

async function autoPlanSprint({ projectId, userId, service = "gemini" }) {
  const pid = Number(projectId);
  requireMember(pid, userId);
  const project = store.projects.get(pid);
  const members = store.members.get(pid) || [];

  const { data } = await generateStructuredJSON({
    prompt: `PROJECT: ${project.title}\nPITCH: ${project.pitch}\nSTACK: ${(project.tech_stack || []).join(", ")}\nTEAM MEMBERS: ${JSON.stringify(
      members.map((m) => ({ userId: m.user_id, name: m.user_name, role: m.role }))
    )}`,
    systemPrompt: `
You are an Engineering Manager planning a 48-hour hackathon / MVP sprint.
Generate 6 concrete, high-impact Kanban tasks distributed across the team's roles.
Return ONLY valid JSON:
{
  "tasks": [
    { "title": "<actionable task>", "description": "<1 sentence acceptance criteria>", "priority": "high" | "medium" | "low", "roleTarget": "<matching member role>", "dueDate": "Day 1" }
  ]
}
`.trim(),
    service,
    userId,
    endpoint: "collab_auto_sprint",
    validate: (obj) => {
      if (!obj || !Array.isArray(obj.tasks) || obj.tasks.length === 0) {
        return { ok: false, error: '"tasks" must be a non-empty array' };
      }
      return { ok: true, data: obj.tasks.slice(0, 8) };
    },
    maxRetries: 1,
  });

  const created = data.map((t, idx) => {
    const matchedMember =
      members.find((m) => m.role.toLowerCase() === String(t.roleTarget || "").toLowerCase()) ||
      members[idx % members.length];
    return createTask({
      projectId: pid,
      userId,
      title: t.title,
      description: t.description,
      priority: t.priority,
      assigneeId: matchedMember?.user_id || null,
      dueDate: t.dueDate || "Sprint 1",
    });
  });

  return created;
}

// ------------------ NOTION-STYLE DOCS + HACKATHON PITCH KIT ------------------
function createDoc({ projectId, userId, userName, title, icon = "📄", content = "" }) {
  const pid = Number(projectId);
  requireMember(pid, userId);
  if (!title || !String(title).trim()) throw new Error("Document title is required.");

  const doc = {
    id: nextId(),
    project_id: pid,
    title: String(title).trim().slice(0, 200),
    icon: String(icon || "📄").slice(0, 8),
    content: String(content || ""),
    updated_by: userName || "Member",
    updated_at: new Date().toISOString(),
  };

  const docs = store.docs.get(pid) || [];
  docs.unshift(doc);
  store.docs.set(pid, docs);
  return doc;
}

function updateDoc({ projectId, userId, userName, docId, title, content, icon }) {
  const pid = Number(projectId);
  requireMember(pid, userId);
  const docs = store.docs.get(pid) || [];
  const doc = docs.find((d) => String(d.id) === String(docId));
  if (!doc) throw new Error("Document not found.");

  if (title !== undefined) doc.title = String(title).trim().slice(0, 200);
  if (content !== undefined) doc.content = String(content);
  if (icon !== undefined) doc.icon = String(icon).slice(0, 8);
  doc.updated_by = userName || "Member";
  doc.updated_at = new Date().toISOString();
  return doc;
}

function deleteDoc({ projectId, userId, docId }) {
  const pid = Number(projectId);
  requireMember(pid, userId);
  const docs = store.docs.get(pid) || [];
  const idx = docs.findIndex((d) => String(d.id) === String(docId));
  if (idx === -1) throw new Error("Document not found.");
  docs.splice(idx, 1);
  return true;
}

async function generateHackathonKit({ projectId, userId, userName, service = "gemini" }) {
  const pid = Number(projectId);
  requireMember(pid, userId);
  const project = store.projects.get(pid);
  const tasks = store.tasks.get(pid) || [];
  const docs = store.docs.get(pid) || [];

  const res = await aiGateway.generate({
    prompt: `PROJECT: ${project.title}\nCATEGORY: ${project.category}\nPITCH: ${project.pitch}\nTECH STACK: ${(project.tech_stack || []).join(", ")}\nTASKS: ${JSON.stringify(
      tasks.map((t) => ({ title: t.title, status: t.status }))
    )}\nEXISTING DOCS:\n${docs.map((d) => `## ${d.title}\n${d.content.slice(0, 800)}`).join("\n\n")}`,
    systemPrompt: `
You are a Hackathon Winner & Developer Advocate.
Produce a polished, submission-ready Markdown document containing:
1. **GitHub / Devpost README** (Problem, Solution, System Architecture, Tech Stack, Key Features)
2. **3-Minute Demo Pitch Script** (Hook → Live Demo Flow → Engineering Depth → Future Scope)
Use crisp, impactful engineering language.
`.trim(),
    service,
    userId,
    endpoint: "collab_hackathon_kit",
    useCache: false,
  });

  return createDoc({
    projectId: pid,
    userId,
    userName,
    title: "Hackathon Pitch & README Kit",
    icon: "🏆",
    content: res.text,
  });
}

module.exports = {
  channelBus,
  computeTeammateMatchScore,
  listProjects,
  getUserTeams,
  createProject,
  requestToJoin,
  getWorkspace,
  reviewJoinRequest,
  updateMemberRole,
  createChannel,
  listMessages,
  postMessage,
  createTask,
  updateTask,
  deleteTask,
  autoPlanSprint,
  createDoc,
  updateDoc,
  deleteDoc,
  generateHackathonKit,
};
