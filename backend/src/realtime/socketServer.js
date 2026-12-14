// src/realtime/socketServer.js
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const collabService = require("../services/collab.service");

let ioInstance = null;

// projectId -> Map<userId, { userId, name, count }>
const projectPresence = new Map();

function getPresenceList(projectId) {
  const map = projectPresence.get(String(projectId));
  if (!map) return [];
  return Array.from(map.values()).map(({ userId, name }) => ({ userId, name }));
}

function addPresence(projectId, user) {
  const key = String(projectId);
  if (!projectPresence.has(key)) projectPresence.set(key, new Map());
  const map = projectPresence.get(key);
  const existing = map.get(String(user.id));
  if (existing) {
    existing.count += 1;
  } else {
    map.set(String(user.id), { userId: user.id, name: user.name || "Teammate", count: 1 });
  }
  return getPresenceList(key);
}

function removePresence(projectId, userId) {
  const key = String(projectId);
  const map = projectPresence.get(key);
  if (!map) return [];
  const existing = map.get(String(userId));
  if (existing) {
    existing.count -= 1;
    if (existing.count <= 0) map.delete(String(userId));
  }
  if (map.size === 0) projectPresence.delete(key);
  return getPresenceList(key);
}

function initSocketServer(httpServer, allowedOrigins = []) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error("Socket CORS blocked"));
      },
      credentials: true,
    },
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  // Strict JWT authentication on handshake
  ioInstance.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Authentication required"));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = {
        id: decoded.id,
        name: decoded.name || decoded.email || "Member",
        email: decoded.email || "",
      };
      return next();
    } catch {
      return next(new Error("Invalid authentication token"));
    }
  });

  ioInstance.on("connection", (socket) => {
    const joinedProjects = new Set();

    socket.on("project:join", async ({ projectId } = {}, ack) => {
      if (!projectId) return ack?.({ ok: false, error: "projectId required" });
      try {
        // Verify team membership via RBAC service before joining room
        await collabService.getWorkspace(projectId, socket.user.id);
        const room = `project:${projectId}`;
        socket.join(room);
        joinedProjects.add(String(projectId));
        const online = addPresence(projectId, socket.user);
        ioInstance.to(room).emit("presence:update", { projectId, online });
        ack?.({ ok: true, online });
      } catch (err) {
        ack?.({ ok: false, error: err.message || "Forbidden" });
      }
    });

    socket.on("project:leave", ({ projectId } = {}) => {
      if (!projectId || !joinedProjects.has(String(projectId))) return;
      const room = `project:${projectId}`;
      socket.leave(room);
      joinedProjects.delete(String(projectId));
      const online = removePresence(projectId, socket.user.id);
      ioInstance.to(room).emit("presence:update", { projectId, online });
    });

    socket.on("typing:start", ({ projectId, channelId } = {}) => {
      if (!projectId || !channelId || !joinedProjects.has(String(projectId))) return;
      socket.to(`project:${projectId}`).emit("typing:update", {
        channelId,
        userId: socket.user.id,
        userName: socket.user.name,
        typing: true,
      });
    });

    socket.on("typing:stop", ({ projectId, channelId } = {}) => {
      if (!projectId || !channelId || !joinedProjects.has(String(projectId))) return;
      socket.to(`project:${projectId}`).emit("typing:update", {
        channelId,
        userId: socket.user.id,
        userName: socket.user.name,
        typing: false,
      });
    });

    socket.on("disconnect", () => {
      for (const projectId of joinedProjects) {
        const online = removePresence(projectId, socket.user.id);
        ioInstance.to(`project:${projectId}`).emit("presence:update", { projectId, online });
      }
      joinedProjects.clear();
    });
  });

  return ioInstance;
}

function emitChannelMessage(projectId, channelId, message) {
  if (!ioInstance || !message) return;
  ioInstance.to(`project:${projectId}`).emit("channel:message", { channelId, message });
}

function emitKanbanUpdate(projectId, action, payload) {
  if (!ioInstance) return;
  ioInstance.to(`project:${projectId}`).emit("kanban:update", { projectId, action, ...payload });
}

module.exports = {
  initSocketServer,
  emitChannelMessage,
  emitKanbanUpdate,
};
