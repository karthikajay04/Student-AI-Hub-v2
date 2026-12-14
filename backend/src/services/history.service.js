// src/services/history.service.js
const db = require("../db");

// In-memory fallback per user so History works even if Postgres table isn't migrated yet
const memoryHistory = new Map();
let memIdCounter = 1;

function getMemList(userId) {
  if (!memoryHistory.has(userId)) memoryHistory.set(userId, []);
  return memoryHistory.get(userId);
}

async function saveHistory({
  userId,
  toolType,
  title,
  input = {},
  output = {},
  provider = "",
}) {
  if (!userId || !toolType) throw new Error("userId and toolType are required.");
  const safeTitle = String(title || "Untitled Session").trim().slice(0, 255);

  try {
    const res = await db.query(
      `INSERT INTO ai_history (user_id, tool_type, title, input_payload, output_payload, provider)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6)
       RETURNING id, tool_type, title, input_payload, output_payload, provider, created_at`,
      [userId, toolType, safeTitle, JSON.stringify(input), JSON.stringify(output), provider]
    );
    return res.rows[0];
  } catch (err) {
    const record = {
      id: memIdCounter++,
      tool_type: toolType,
      title: safeTitle,
      input_payload: input,
      output_payload: output,
      provider,
      created_at: new Date().toISOString(),
    };
    const list = getMemList(userId);
    list.unshift(record);
    if (list.length > 100) list.pop();
    return record;
  }
}

async function listHistory({ userId, toolType = "", search = "", limit = 30 }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  try {
    const params = [userId];
    const conditions = ["user_id = $1"];

    if (toolType && toolType !== "all") {
      params.push(toolType);
      conditions.push(`tool_type = $${params.length}`);
    }
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(`title ILIKE $${params.length}`);
    }

    params.push(safeLimit);
    const res = await db.query(
      `SELECT id, tool_type, title, input_payload, output_payload, provider, created_at
       FROM ai_history
       WHERE ${conditions.join(" AND ")}
       ORDER BY created_at DESC
       LIMIT $${params.length}`,
      params
    );
    return res.rows;
  } catch (err) {
    let list = getMemList(userId);
    if (toolType && toolType !== "all") {
      list = list.filter((r) => r.tool_type === toolType);
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((r) => r.title.toLowerCase().includes(q));
    }
    return list.slice(0, safeLimit);
  }
}

async function deleteHistory({ userId, id }) {
  try {
    const res = await db.query(
      `DELETE FROM ai_history WHERE id = $1 AND user_id = $2 RETURNING id`,
      [id, userId]
    );
    return res.rowCount > 0;
  } catch (err) {
    const list = getMemList(userId);
    const idx = list.findIndex((r) => String(r.id) === String(id));
    if (idx === -1) return false;
    list.splice(idx, 1);
    return true;
  }
}

async function clearHistory({ userId, toolType = "" }) {
  try {
    if (toolType && toolType !== "all") {
      await db.query(
        `DELETE FROM ai_history WHERE user_id = $1 AND tool_type = $2`,
        [userId, toolType]
      );
    } else {
      await db.query(`DELETE FROM ai_history WHERE user_id = $1`, [userId]);
    }
    return true;
  } catch (err) {
    if (toolType && toolType !== "all") {
      memoryHistory.set(
        userId,
        getMemList(userId).filter((r) => r.tool_type !== toolType)
      );
    } else {
      memoryHistory.set(userId, []);
    }
    return true;
  }
}

module.exports = { saveHistory, listHistory, deleteHistory, clearHistory };
