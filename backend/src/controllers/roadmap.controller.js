const db = require("../db");
const { generateStructuredJSON } = require("../utils/structuredOutput");

const ROADMAP_SYSTEM_PROMPT = `
You are an expert computer science curriculum designer.
Given a study milestone topic, generate 4 to 6 concrete, actionable sub-tasks and a concise study overview note.
Respond ONLY with valid JSON:
{
  "tasks": ["Actionable step 1", "Actionable step 2", "..."],
  "notes": "Concise study guidance and key concepts to focus on."
}
`.trim();

// ----------------- Per-User In-Memory Fallback (when Postgres is offline) -----------------
const memItems = new Map(); // userId -> Array<item>
let memItemSeq = 1;
let memSubSeq = 1;

function getMemList(userId) {
  if (!memItems.has(userId)) memItems.set(userId, []);
  return memItems.get(userId);
}

// Shared helpers used by both REST routes and AI Agent tools (Postgres + offline fallback)
exports.listUserRoadmapItems = async (userId) => {
  try {
    const res = await db.query(
      `SELECT id, title, notes FROM roadmap_items WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`,
      [userId]
    );
    return res.rows;
  } catch {
    return getMemList(userId).slice(0, 10);
  }
};

exports.createUserRoadmapItem = async (userId, { title, notes = "", subTasks = [] }) => {
  const cleanTitle = String(title || "").trim().slice(0, 255);
  const cleanNotes = String(notes || "").trim();
  const cleanSubTasks = Array.isArray(subTasks) ? subTasks.map((s) => String(s).slice(0, 300)).slice(0, 12) : [];

  try {
    const itemRes = await db.query(
      `INSERT INTO roadmap_items (user_id, title, notes, expanded) VALUES ($1, $2, $3, TRUE) RETURNING id, title`,
      [userId, cleanTitle, cleanNotes]
    );
    const item = itemRes.rows[0];
    for (const st of cleanSubTasks) {
      await db.query(`INSERT INTO roadmap_subtasks (item_id, text) VALUES ($1, $2)`, [item.id, st]);
    }
    return { id: item.id, title: item.title, subTaskCount: cleanSubTasks.length };
  } catch {
    const itemId = `mem-rm-${memItemSeq++}`;
    const item = {
      id: itemId,
      user_id: userId,
      title: cleanTitle,
      notes: cleanNotes,
      expanded: true,
      created_at: new Date().toISOString(),
      subTasks: cleanSubTasks.map((text) => ({
        id: `mem-sub-${memSubSeq++}`,
        item_id: itemId,
        text,
        completed: false,
      })),
    };
    getMemList(userId).unshift(item);
    return { id: item.id, title: item.title, subTaskCount: cleanSubTasks.length };
  }
};

// ------------------ ADD MAIN ITEM ------------------
exports.addItem = async (req, res) => {
  const { title } = req.body || {};
  const userId = req.user.id;

  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: "Title is required." });
  }

  const cleanTitle = String(title).trim().slice(0, 255);

  try {
    const result = await db.query(
      `INSERT INTO roadmap_items (user_id, title)
       VALUES ($1, $2)
       RETURNING *`,
      [userId, cleanTitle]
    );
    return res.json({ item: { ...result.rows[0], subTasks: [] } });
  } catch {
    const item = {
      id: `mem-rm-${memItemSeq++}`,
      user_id: userId,
      title: cleanTitle,
      notes: "",
      expanded: true,
      created_at: new Date().toISOString(),
      subTasks: [],
    };
    getMemList(userId).unshift(item);
    return res.json({ item });
  }
};

// ------------------ GET ALL ITEMS ------------------
exports.getItems = async (req, res) => {
  const userId = req.user.id;

  try {
    const items = await db.query(
      `SELECT * FROM roadmap_items WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId]
    );

    const subtasks = await db.query(
      `SELECT * FROM roadmap_subtasks WHERE item_id IN (
         SELECT id FROM roadmap_items WHERE user_id = $1
       ) ORDER BY id ASC`,
      [userId]
    );

    const itemsWithSubtasks = items.rows.map((item) => ({
      ...item,
      subTasks: subtasks.rows.filter((t) => t.item_id === item.id),
    }));

    return res.json({ items: itemsWithSubtasks });
  } catch {
    return res.json({ items: getMemList(userId) });
  }
};

// ------------------ UPDATE MAIN ITEM ------------------
exports.updateItem = async (req, res) => {
  const { notes, title, expanded } = req.body || {};
  const { id } = req.params;
  const userId = req.user.id;

  try {
    const result = await db.query(
      `UPDATE roadmap_items SET
          title = COALESCE($1, title),
          notes = COALESCE($2, notes),
          expanded = COALESCE($3, expanded)
       WHERE id = $4 AND user_id = $5
       RETURNING id`,
      [title, notes, expanded, id, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Roadmap item not found." });
    }
    return res.json({ success: true });
  } catch {
    const list = getMemList(userId);
    const target = list.find((it) => String(it.id) === String(id));
    if (!target) return res.status(404).json({ error: "Roadmap item not found." });
    if (title !== undefined) target.title = String(title).slice(0, 255);
    if (notes !== undefined) target.notes = String(notes);
    if (expanded !== undefined) target.expanded = Boolean(expanded);
    return res.json({ success: true });
  }
};

// ------------------ DELETE ITEM (OWNERSHIP CHECKED) ------------------
exports.deleteItem = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  try {
    const result = await db.query(
      `DELETE FROM roadmap_items WHERE id = $1 AND user_id = $2 RETURNING id`,
      [id, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Roadmap item not found." });
    }
    return res.json({ success: true });
  } catch {
    const list = getMemList(userId);
    const next = list.filter((it) => String(it.id) !== String(id));
    if (next.length === list.length) {
      return res.status(404).json({ error: "Roadmap item not found." });
    }
    memItems.set(userId, next);
    return res.json({ success: true });
  }
};

// ------------------ ADD SUBTASK (OWNERSHIP CHECKED) ------------------
exports.addSubtask = async (req, res) => {
  const { id } = req.params;
  const { text } = req.body || {};
  const userId = req.user.id;

  if (!text || !String(text).trim()) {
    return res.status(400).json({ error: "Subtask text is required." });
  }

  const cleanText = String(text).trim().slice(0, 300);

  try {
    const ownerCheck = await db.query(
      `SELECT id FROM roadmap_items WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    if (ownerCheck.rowCount === 0) {
      return res.status(404).json({ error: "Roadmap item not found." });
    }

    const result = await db.query(
      `INSERT INTO roadmap_subtasks (item_id, text)
       VALUES ($1, $2)
       RETURNING *`,
      [id, cleanText]
    );
    return res.json({ subtask: result.rows[0] });
  } catch {
    const target = getMemList(userId).find((it) => String(it.id) === String(id));
    if (!target) return res.status(404).json({ error: "Roadmap item not found." });
    const subtask = {
      id: `mem-st-${memSubSeq++}`,
      item_id: target.id,
      text: cleanText,
      done: false,
    };
    target.subTasks.push(subtask);
    return res.json({ subtask });
  }
};

// ------------------ TOGGLE SUBTASK (OWNERSHIP CHECKED) ------------------
exports.toggleSubtask = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  try {
    const result = await db.query(
      `UPDATE roadmap_subtasks s
       SET done = NOT s.done
       FROM roadmap_items i
       WHERE s.id = $1 AND s.item_id = i.id AND i.user_id = $2
       RETURNING s.*`,
      [id, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Subtask not found." });
    }
    return res.json({ subtask: result.rows[0] });
  } catch {
    for (const item of getMemList(userId)) {
      const st = item.subTasks.find((t) => String(t.id) === String(id));
      if (st) {
        st.done = !st.done;
        return res.json({ subtask: st });
      }
    }
    return res.status(404).json({ error: "Subtask not found." });
  }
};

// ------------------ DELETE SUBTASK (OWNERSHIP CHECKED) ------------------
exports.deleteSubtask = async (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;

  try {
    const result = await db.query(
      `DELETE FROM roadmap_subtasks s
       USING roadmap_items i
       WHERE s.id = $1 AND s.item_id = i.id AND i.user_id = $2
       RETURNING s.id`,
      [id, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Subtask not found." });
    }
    return res.json({ success: true });
  } catch {
    for (const item of getMemList(userId)) {
      const before = item.subTasks.length;
      item.subTasks = item.subTasks.filter((t) => String(t.id) !== String(id));
      if (item.subTasks.length < before) {
        return res.json({ success: true });
      }
    }
    return res.status(404).json({ error: "Subtask not found." });
  }
};

// ------------------ AI GENERATION (SERVER-CONTROLLED STRUCTURED JSON + BYOK) ------------------
exports.generateAI = async (req, res) => {
  const { title, service = "gemini" } = req.body || {};
  const cleanTitle = String(title || "").trim();

  if (!cleanTitle) {
    return res.status(400).json({ error: "Topic title is required." });
  }

  try {
    const { data, meta } = await generateStructuredJSON({
      prompt: `Create an actionable study roadmap breakdown for: "${cleanTitle.slice(0, 300)}"`,
      systemPrompt: ROADMAP_SYSTEM_PROMPT,
      service,
      userId: req.user?.id || null,
      endpoint: "roadmap_generate",
      validate: (obj) => {
        if (!obj || !Array.isArray(obj.tasks)) {
          return { ok: false, error: '"tasks" must be an array of strings' };
        }
        return {
          ok: true,
          data: {
            tasks: obj.tasks.map((t) => String(t).trim()).filter(Boolean).slice(0, 8),
            notes: String(obj.notes || "").trim(),
          },
        };
      },
      maxRetries: 1,
    });

    return res.json({ ...data, meta });
  } catch (err) {
    console.error("Roadmap generateAI error:", err.message);
    return res.status(502).json({ error: err.message || "AI generation failed." });
  }
};
