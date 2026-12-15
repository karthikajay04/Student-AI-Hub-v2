const db = require("../db");

// Per-user in-memory fallback when PostgreSQL is offline
const memNotes = new Map(); // userId -> Array<{ id, title, content }>
let memNoteSeq = 1;

function getMemNotes(userId) {
  if (!memNotes.has(userId)) memNotes.set(userId, []);
  return memNotes.get(userId);
}

// Shared helpers used by AI Agent tools (Postgres + offline fallback)
exports.listUserNotes = async (userId) => {
  try {
    const result = await db.query(
      "SELECT id, title, content FROM notes WHERE user_id = $1 ORDER BY id DESC LIMIT 10",
      [userId]
    );
    return result.rows;
  } catch {
    return getMemNotes(userId).slice(0, 10);
  }
};

exports.createUserNote = async (userId, { title, content }) => {
  const cleanTitle = String(title || "AI Study Note").trim().slice(0, 255);
  const cleanContent = String(content || "").trim();
  try {
    const result = await db.query(
      `INSERT INTO notes (user_id, title, content) VALUES ($1, $2, $3) RETURNING id, title, content`,
      [userId, cleanTitle, cleanContent]
    );
    return result.rows[0];
  } catch {
    const note = { id: `mem-note-${memNoteSeq++}`, title: cleanTitle, content: cleanContent };
    getMemNotes(userId).unshift(note);
    return note;
  }
};

// GET all notes for logged-in user
exports.getNotes = async (req, res) => {
  try {
    const result = await db.query(
      "SELECT id, title, content FROM notes WHERE user_id = $1 ORDER BY id DESC",
      [req.user.id]
    );
    return res.json(result.rows);
  } catch {
    return res.json(getMemNotes(req.user.id));
  }
};

// ADD a note
exports.addNote = async (req, res) => {
  const title = String(req.body?.title || "Untitled Note").trim().slice(0, 255);
  const content = String(req.body?.content || "").trim();

  if (!content) {
    return res.status(400).json({ error: "Note content is required." });
  }

  try {
    const result = await db.query(
      `INSERT INTO notes (user_id, title, content)
       VALUES ($1, $2, $3)
       RETURNING id, title, content`,
      [req.user.id, title, content]
    );
    return res.json(result.rows[0]);
  } catch {
    const note = { id: `mem-note-${memNoteSeq++}`, title, content };
    getMemNotes(req.user.id).unshift(note);
    return res.json(note);
  }
};

// DELETE a note
exports.deleteNote = async (req, res) => {
  try {
    await db.query("DELETE FROM notes WHERE id = $1 AND user_id = $2", [
      req.params.id,
      req.user.id,
    ]);
    return res.json({ success: true });
  } catch {
    const list = getMemNotes(req.user.id);
    memNotes.set(
      req.user.id,
      list.filter((n) => String(n.id) !== String(req.params.id))
    );
    return res.json({ success: true });
  }
};
