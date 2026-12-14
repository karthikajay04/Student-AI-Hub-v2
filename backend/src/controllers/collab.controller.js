// src/controllers/collab.controller.js
const collabService = require("../services/collab.service");
const { emitChannelMessage, emitKanbanUpdate } = require("../realtime/socketServer");

const MAX_MSG_CHARS = 4000;
const MAX_DOC_CHARS = 50000;

exports.listProjects = (req, res) => {
  try {
    const { category = "all", search = "" } = req.query;
    const projects = collabService.listProjects({
      userId: req.user.id,
      category,
      search,
    });
    const myTeams = collabService.getUserTeams(req.user.id);
    return res.status(200).json({ projects, myTeams });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load projects." });
  }
};

exports.createProject = (req, res) => {
  try {
    const project = collabService.createProject({
      userId: req.user.id,
      userName: req.user.name,
      ...req.body,
    });
    return res.status(201).json({ project });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
};

exports.requestToJoin = async (req, res) => {
  try {
    const request = await collabService.requestToJoin({
      projectId: req.params.projectId,
      userId: req.user.id,
      userName: req.user.name,
      requestedRole: req.body.requestedRole,
      message: req.body.message,
    });
    return res.status(201).json({ request });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
};

exports.getWorkspace = async (req, res) => {
  try {
    const workspace = await collabService.getWorkspace(req.params.projectId, req.user.id);
    return res.status(200).json(workspace);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
};

exports.reviewJoinRequest = (req, res) => {
  try {
    const result = collabService.reviewJoinRequest({
      projectId: req.params.projectId,
      reviewerId: req.user.id,
      requestId: req.params.requestId,
      decision: req.body.decision,
      assignedRole: req.body.assignedRole,
    });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
};

exports.updateMemberRole = (req, res) => {
  try {
    const member = collabService.updateMemberRole({
      projectId: req.params.projectId,
      actorId: req.user.id,
      targetUserId: req.params.memberUserId,
      role: req.body.role,
    });
    return res.status(200).json({ member });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
};

exports.createChannel = (req, res) => {
  try {
    const channel = collabService.createChannel({
      projectId: req.params.projectId,
      userId: req.user.id,
      name: req.body.name,
      description: req.body.description,
    });
    return res.status(201).json({ channel });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
};

exports.listMessages = (req, res) => {
  try {
    const messages = collabService.listMessages({
      projectId: req.params.projectId,
      channelId: req.params.channelId,
      userId: req.user.id,
    });
    return res.status(200).json({ messages });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
};

exports.streamChannel = (req, res) => {
  try {
    // Verify membership first
    collabService.listMessages({
      projectId: req.params.projectId,
      channelId: req.params.channelId,
      userId: req.user.id,
    });

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const eventKey = `channel:${req.params.channelId}`;
    const listener = (msg) => {
      res.write(`data: ${JSON.stringify(msg)}\n\n`);
    };

    const keepAlive = setInterval(() => {
      res.write(": ping\n\n");
    }, 25000);

    collabService.channelBus.setMaxListeners(100);
    collabService.channelBus.on(eventKey, listener);
    req.on("close", () => {
      clearInterval(keepAlive);
      collabService.channelBus.off(eventKey, listener);
    });
  } catch (err) {
    return res.status(err.status || 403).json({ error: err.message });
  }
};

exports.postMessage = async (req, res) => {
  try {
    const content = String(req.body?.content || "");
    if (content.length > MAX_MSG_CHARS) {
      return res.status(400).json({ error: `Message exceeds ${MAX_MSG_CHARS} characters.` });
    }
    const result = await collabService.postMessage({
      projectId: req.params.projectId,
      channelId: req.params.channelId,
      userId: req.user.id,
      userName: req.user.name,
      content,
      service: req.body.service || "gemini",
    });
    if (result.message) {
      emitChannelMessage(req.params.projectId, req.params.channelId, result.message);
    }
    if (result.aiMessage) {
      emitChannelMessage(req.params.projectId, req.params.channelId, result.aiMessage);
    }
    return res.status(201).json(result);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
};

exports.createTask = (req, res) => {
  try {
    const task = collabService.createTask({
      projectId: req.params.projectId,
      userId: req.user.id,
      ...req.body,
    });
    emitKanbanUpdate(req.params.projectId, "create", { task });
    return res.status(201).json({ task });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
};

exports.updateTask = (req, res) => {
  try {
    const task = collabService.updateTask({
      projectId: req.params.projectId,
      userId: req.user.id,
      taskId: req.params.taskId,
      ...req.body,
    });
    emitKanbanUpdate(req.params.projectId, "update", { task });
    return res.status(200).json({ task });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
};

exports.deleteTask = (req, res) => {
  try {
    collabService.deleteTask({
      projectId: req.params.projectId,
      userId: req.user.id,
      taskId: req.params.taskId,
    });
    emitKanbanUpdate(req.params.projectId, "delete", { taskId: req.params.taskId });
    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
};

exports.autoPlanSprint = async (req, res) => {
  try {
    const tasks = await collabService.autoPlanSprint({
      projectId: req.params.projectId,
      userId: req.user.id,
      service: req.body.service || "gemini",
    });
    emitKanbanUpdate(req.params.projectId, "bulk", { tasks });
    return res.status(201).json({ tasks });
  } catch (err) {
    return res.status(err.status || 502).json({ error: err.message });
  }
};

exports.createDoc = (req, res) => {
  try {
    const doc = collabService.createDoc({
      projectId: req.params.projectId,
      userId: req.user.id,
      userName: req.user.name,
      ...req.body,
    });
    return res.status(201).json({ doc });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
};

exports.updateDoc = (req, res) => {
  try {
    if (String(req.body?.content || "").length > MAX_DOC_CHARS) {
      return res.status(400).json({ error: `Document exceeds ${MAX_DOC_CHARS} characters.` });
    }
    const doc = collabService.updateDoc({
      projectId: req.params.projectId,
      userId: req.user.id,
      userName: req.user.name,
      docId: req.params.docId,
      ...req.body,
    });
    return res.status(200).json({ doc });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
};

exports.deleteDoc = (req, res) => {
  try {
    collabService.deleteDoc({
      projectId: req.params.projectId,
      userId: req.user.id,
      docId: req.params.docId,
    });
    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
};

exports.generateHackathonKit = async (req, res) => {
  try {
    const doc = await collabService.generateHackathonKit({
      projectId: req.params.projectId,
      userId: req.user.id,
      userName: req.user.name,
      service: req.body.service || "gemini",
    });
    return res.status(201).json({ doc });
  } catch (err) {
    return res.status(err.status || 502).json({ error: err.message });
  }
};
