// src/routes/collab.routes.js
const express = require("express");
const auth = require("../middleware/auth");
const { aiLimiter } = require("../middleware/rateLimit");
const collabController = require("../controllers/collab.controller");

const router = express.Router();
router.use(auth);

// Idea Feed & Project Creation
router.get("/projects", collabController.listProjects);
router.post("/projects", collabController.createProject);
router.post("/projects/:projectId/join", collabController.requestToJoin);

// Team Workspace (Membership & RBAC protected)
router.get("/projects/:projectId/workspace", collabController.getWorkspace);
router.post("/projects/:projectId/requests/:requestId/review", collabController.reviewJoinRequest);
router.put("/projects/:projectId/members/:memberUserId/role", collabController.updateMemberRole);

// Apply AI rate limiter only when a channel message invokes @ai
const maybeAiLimiter = (req, res, next) => {
  if (String(req.body?.content || "").trim().toLowerCase().startsWith("@ai")) {
    return aiLimiter(req, res, next);
  }
  return next();
};

// Discord-Style Channels + Socket.IO / SSE Live Messaging
router.post("/projects/:projectId/channels", collabController.createChannel);
router.get("/projects/:projectId/channels/:channelId/messages", collabController.listMessages);
router.get("/projects/:projectId/channels/:channelId/stream", collabController.streamChannel);
router.post("/projects/:projectId/channels/:channelId/messages", maybeAiLimiter, collabController.postMessage);

// Kanban Task Allocation + AI Sprint Planner
router.post("/projects/:projectId/tasks", collabController.createTask);
router.put("/projects/:projectId/tasks/:taskId", collabController.updateTask);
router.delete("/projects/:projectId/tasks/:taskId", collabController.deleteTask);
router.post("/projects/:projectId/tasks/ai-plan", aiLimiter, collabController.autoPlanSprint);

// Notion-Style Collaborative Docs + Hackathon Pitch Kit
router.post("/projects/:projectId/docs", collabController.createDoc);
router.put("/projects/:projectId/docs/:docId", collabController.updateDoc);
router.delete("/projects/:projectId/docs/:docId", collabController.deleteDoc);
router.post("/projects/:projectId/docs/hackathon-kit", aiLimiter, collabController.generateHackathonKit);

module.exports = router;
