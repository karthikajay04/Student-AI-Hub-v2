// src/services/rag.service.js
const db = require("../db");
const aiGateway = require("./aiGateway.service");
const { embedText, toPgVector } = require("./embeddings.service");
const { RAG_GROUNDED_QA, RAG_FLASHCARDS } = require("../prompts/systemPrompts");
const { generateStructuredJSON } = require("../utils/structuredOutput");

const DEFAULT_CHUNK_SIZE = 800;
const DEFAULT_CHUNK_OVERLAP = 150;
const MAX_CHUNKS_PER_DOC = 120;
const RRF_K = 60;

// ----------------- In-Memory Offline Fallback Store -----------------
const memDocs = new Map(); // userId -> Array<doc>
const memChunks = new Map(); // userId -> Array<chunkWithVector>
let memIdSeq = 1;

function cosineSimilarity(a = [], b = []) {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function keywordOverlapScore(query, text) {
  const tokens = String(query || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
  if (!tokens.length) return 0;
  const hay = String(text || "").toLowerCase();
  let hits = 0;
  for (const tok of tokens) {
    if (hay.includes(tok)) hits += 1;
  }
  return hits / tokens.length;
}

/**
 * Paragraph & sentence-aware overlapping text chunker.
 */
function chunkText(text, chunkSize = DEFAULT_CHUNK_SIZE, overlap = DEFAULT_CHUNK_OVERLAP) {
  const normalized = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  let current = "";
  let charCursor = 0;

  const pushChunk = (content) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    chunks.push({
      chunkIndex: chunks.length,
      content: trimmed,
      metadata: {
        charStart: charCursor,
        charEnd: charCursor + trimmed.length,
        wordCount: trimmed.split(/\s+/).length,
      },
    });
    charCursor += Math.max(1, trimmed.length - overlap);
  };

  for (const para of paragraphs) {
    if ((current + "\n\n" + para).length <= chunkSize) {
      current = current ? `${current}\n\n${para}` : para;
    } else {
      if (current) {
        pushChunk(current);
        const tail = current.slice(-overlap);
        current = tail ? `${tail}\n\n${para}` : para;
      } else {
        current = para;
      }

      while (current.length > chunkSize) {
        const slice = current.slice(0, chunkSize);
        const lastPeriod = slice.lastIndexOf(". ");
        const cutAt = lastPeriod > chunkSize * 0.5 ? lastPeriod + 1 : chunkSize;
        pushChunk(current.slice(0, cutAt));
        current = current.slice(Math.max(0, cutAt - overlap)).trim();
      }
    }
  }

  if (current.trim()) {
    pushChunk(current);
  }

  return chunks;
}

/**
 * Ingests a document (PDF, text, YouTube transcript, or note) into the Hybrid RAG Knowledge Base.
 * Uses multi-row batch INSERTs in Postgres and falls back cleanly to in-memory storage if DB is offline.
 */
async function ingestDocument({
  userId,
  title,
  content,
  sourceType = "text",
  sourceRef = "",
  summary = "",
}) {
  if (!userId) throw new Error("userId is required for ingestion.");
  if (!content || !content.trim()) throw new Error("Document content is empty.");

  const allChunks = chunkText(content);
  if (allChunks.length === 0) throw new Error("No indexable chunks produced.");

  const truncated = allChunks.length > MAX_CHUNKS_PER_DOC;
  const chunks = truncated ? allChunks.slice(0, MAX_CHUNKS_PER_DOC) : allChunks;
  const cleanTitle = (title || "Untitled Document").slice(0, 255);

  let embeddingProvider = "unknown";
  const embeddedChunks = [];
  const BATCH_SIZE = 5;

  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async (chunk) => {
        const { vector, provider } = await embedText(chunk.content);
        embeddingProvider = provider;
        return { ...chunk, vector };
      })
    );
    embeddedChunks.push(...results);
  }

  try {
    const docRes = await db.query(
      `INSERT INTO knowledge_documents (user_id, source_type, title, source_ref, summary, chunk_count)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [userId, sourceType, cleanTitle, sourceRef, summary, embeddedChunks.length]
    );

    const document = docRes.rows[0];

    // Multi-row parameterized batch INSERT (eliminates N+1 sequential queries)
    const INSERT_BATCH = 20;
    for (let i = 0; i < embeddedChunks.length; i += INSERT_BATCH) {
      const slice = embeddedChunks.slice(i, i + INSERT_BATCH);
      const values = [];
      const placeholders = slice.map((item, idx) => {
        const base = idx * 6;
        values.push(
          document.id,
          userId,
          item.chunkIndex,
          item.content,
          JSON.stringify(item.metadata),
          toPgVector(item.vector)
        );
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}::jsonb, $${base + 6}::vector)`;
      });

      await db.query(
        `INSERT INTO knowledge_chunks (document_id, user_id, chunk_index, content, metadata, embedding)
         VALUES ${placeholders.join(", ")}`,
        values
      );
    }

    return {
      document,
      chunksIndexed: embeddedChunks.length,
      truncated,
      embeddingProvider,
    };
  } catch (dbErr) {
    // Graceful in-memory fallback when PostgreSQL is offline
    const docId = `mem-doc-${memIdSeq++}`;
    const doc = {
      id: docId,
      user_id: userId,
      source_type: sourceType,
      title: cleanTitle,
      source_ref: sourceRef,
      summary,
      chunk_count: embeddedChunks.length,
      created_at: new Date().toISOString(),
    };

    const userDocs = memDocs.get(userId) || [];
    userDocs.unshift(doc);
    memDocs.set(userId, userDocs);

    const userChunks = memChunks.get(userId) || [];
    for (const item of embeddedChunks) {
      userChunks.push({
        id: `mem-chunk-${memIdSeq++}`,
        document_id: docId,
        user_id: userId,
        chunk_index: item.chunkIndex,
        content: item.content,
        metadata: item.metadata,
        document_title: cleanTitle,
        source_type: sourceType,
        source_ref: sourceRef,
        vector: item.vector,
      });
    }
    memChunks.set(userId, userChunks);

    return {
      document: doc,
      chunksIndexed: embeddedChunks.length,
      truncated,
      embeddingProvider: `${embeddingProvider} (memory)`,
    };
  }
}

/**
 * Hybrid Search: Combines pgvector cosine similarity + PostgreSQL Full-Text Search (tsvector)
 * and merges them using Reciprocal Rank Fusion (RRF), with optional documentId scoping.
 */
async function hybridSearch({ userId, query, topK = 5, documentId = null }) {
  const candidateLimit = Math.max(topK * 3, 15);
  const { vector, provider: embeddingProvider } = await embedText(query);
  const pgVec = toPgVector(vector);

  try {
    const docFilterSql = documentId ? " AND c.document_id = $4" : "";
    const vecParams = documentId
      ? [pgVec, userId, candidateLimit, documentId]
      : [pgVec, userId, candidateLimit];
    const ftsParams = documentId
      ? [query, userId, candidateLimit, documentId]
      : [query, userId, candidateLimit];

    const [vectorRes, ftsRes] = await Promise.all([
      db.query(
        `SELECT
           c.id, c.document_id, c.chunk_index, c.content, c.metadata,
           d.title AS document_title, d.source_type, d.source_ref,
           1 - (c.embedding <=> $1::vector) AS vector_score
         FROM knowledge_chunks c
         JOIN knowledge_documents d ON d.id = c.document_id
         WHERE c.user_id = $2${docFilterSql}
         ORDER BY c.embedding <=> $1::vector ASC
         LIMIT $3`,
        vecParams
      ),
      db.query(
        `SELECT
           c.id, c.document_id, c.chunk_index, c.content, c.metadata,
           d.title AS document_title, d.source_type, d.source_ref,
           ts_rank_cd(c.tsv, plainto_tsquery('english', $1)) AS keyword_score
         FROM knowledge_chunks c
         JOIN knowledge_documents d ON d.id = c.document_id
         WHERE c.user_id = $2
           AND c.tsv @@ plainto_tsquery('english', $1)${docFilterSql}
         ORDER BY keyword_score DESC
         LIMIT $3`,
        ftsParams
      ),
    ]);

    return fuseWithRRF(vectorRes.rows, ftsRes.rows, topK, embeddingProvider);
  } catch {
    // In-memory Hybrid RRF fallback
    const allUserChunks = (memChunks.get(userId) || []).filter(
      (c) => !documentId || String(c.document_id) === String(documentId)
    );

    const vectorRows = allUserChunks
      .map((c) => ({ ...c, vector_score: cosineSimilarity(vector, c.vector) }))
      .sort((a, b) => b.vector_score - a.vector_score)
      .slice(0, candidateLimit);

    const ftsRows = allUserChunks
      .map((c) => ({ ...c, keyword_score: keywordOverlapScore(query, c.content) }))
      .filter((c) => c.keyword_score > 0)
      .sort((a, b) => b.keyword_score - a.keyword_score)
      .slice(0, candidateLimit);

    return fuseWithRRF(vectorRows, ftsRows, topK, `${embeddingProvider} (memory)`);
  }
}

function fuseWithRRF(vectorRows, ftsRows, topK, embeddingProvider) {
  const merged = new Map();

  vectorRows.forEach((row, idx) => {
    const rank = idx + 1;
    merged.set(row.id, {
      ...row,
      vectorRank: rank,
      keywordRank: null,
      rrfScore: 1 / (RRF_K + rank),
    });
  });

  ftsRows.forEach((row, idx) => {
    const rank = idx + 1;
    const existing = merged.get(row.id);
    if (existing) {
      existing.keywordRank = rank;
      existing.keyword_score = row.keyword_score;
      existing.rrfScore += 1 / (RRF_K + rank);
    } else {
      merged.set(row.id, {
        ...row,
        vectorRank: null,
        keywordRank: rank,
        rrfScore: 1 / (RRF_K + rank),
      });
    }
  });

  const ranked = Array.from(merged.values())
    .sort((a, b) => b.rrfScore - a.rrfScore)
    .slice(0, topK);

  return {
    chunks: ranked,
    retrievalMeta: {
      embeddingProvider,
      vectorCandidates: vectorRows.length,
      keywordCandidates: ftsRows.length,
      returnedChunks: ranked.length,
    },
  };
}

/**
 * Grounded Q&A over the user's indexed Knowledge Base with inline [1], [2] citations.
 */
async function queryKnowledgeBase({
  userId,
  query,
  topK = 5,
  documentId = null,
  service = "gemini",
}) {
  const { chunks, retrievalMeta } = await hybridSearch({ userId, query, topK, documentId });

  if (chunks.length === 0) {
    return {
      answer:
        "No matching indexed sources found. Upload a PDF, paste notes, or summarize a YouTube lecture first to index it.",
      citations: [],
      retrievalMeta,
    };
  }

  const contextBlock = chunks
    .map(
      (c, i) =>
        `[${i + 1}] Source: "${c.document_title}" (${c.source_type}, chunk #${c.chunk_index + 1})\n${c.content}`
    )
    .join("\n\n---\n\n");

  const prompt = `Context Sources:\n${contextBlock}\n\nQuestion:\n${query}`;

  const aiResult = await aiGateway.generate({
    prompt,
    systemPrompt: RAG_GROUNDED_QA,
    service,
    userId,
    endpoint: "rag_query",
  });

  const citations = chunks.map((c, i) => ({
    index: i + 1,
    documentId: c.document_id,
    title: c.document_title,
    sourceType: c.source_type,
    sourceRef: c.source_ref,
    chunkIndex: c.chunk_index,
    rrfScore: Number(c.rrfScore.toFixed(4)),
    snippet: c.content.slice(0, 220) + (c.content.length > 220 ? "..." : ""),
  }));

  return {
    answer: aiResult.text,
    citations,
    retrievalMeta,
    meta: aiResult.meta,
  };
}

async function listDocuments(userId) {
  try {
    const res = await db.query(
      `SELECT id, source_type, title, source_ref, summary, chunk_count, created_at
       FROM knowledge_documents
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );
    return res.rows;
  } catch {
    return memDocs.get(userId) || [];
  }
}

async function deleteDocument(userId, documentId) {
  try {
    const res = await db.query(
      `DELETE FROM knowledge_documents WHERE id = $1 AND user_id = $2 RETURNING id`,
      [documentId, userId]
    );
    return res.rowCount > 0;
  } catch {
    const docs = memDocs.get(userId) || [];
    const nextDocs = docs.filter((d) => String(d.id) !== String(documentId));
    if (nextDocs.length === docs.length) return false;
    memDocs.set(userId, nextDocs);
    const chunks = memChunks.get(userId) || [];
    memChunks.set(
      userId,
      chunks.filter((c) => String(c.document_id) !== String(documentId))
    );
    return true;
  }
}

/**
 * Generates Active-Recall Flashcards & Multiple-Choice Quiz from indexed RAG chunks or raw text.
 */
async function generateFlashcardsAndQuiz({
  userId,
  topic = "",
  rawText = "",
  service = "gemini",
}) {
  let sourceMaterial = String(rawText || "").trim();

  if (!sourceMaterial && topic.trim()) {
    const { chunks } = await hybridSearch({ userId, query: topic.trim(), topK: 6 });
    sourceMaterial = chunks
      .map((c, i) => `[${i + 1}] (${c.document_title}): ${c.content}`)
      .join("\n\n");
  } else if (!sourceMaterial) {
    try {
      const res = await db.query(
        `SELECT c.content, d.title AS document_title
         FROM knowledge_chunks c
         JOIN knowledge_documents d ON d.id = c.document_id
         WHERE c.user_id = $1
         ORDER BY c.created_at DESC
         LIMIT 6`,
        [userId]
      );
      sourceMaterial = res.rows
        .map((r, i) => `[${i + 1}] (${r.document_title}): ${r.content}`)
        .join("\n\n");
    } catch {
      const fallbackChunks = (memChunks.get(userId) || []).slice(0, 6);
      sourceMaterial = fallbackChunks
        .map((r, i) => `[${i + 1}] (${r.document_title}): ${r.content}`)
        .join("\n\n");
    }
  }

  if (!sourceMaterial) {
    throw new Error(
      "No study material found. Summarize a PDF/YouTube video first or paste text to generate flashcards."
    );
  }

  const { data, meta } = await generateStructuredJSON({
    prompt: `STUDY MATERIAL:\n${sourceMaterial.slice(0, 14000)}`,
    systemPrompt: RAG_FLASHCARDS,
    service,
    userId,
    endpoint: "rag_flashcards",
    validate: (obj) => {
      if (!obj || !Array.isArray(obj.flashcards)) {
        return { ok: false, error: '"flashcards" must be an array' };
      }
      return {
        ok: true,
        data: {
          flashcards: obj.flashcards.slice(0, 8).map((f, i) => ({
            id: f.id || i + 1,
            front: String(f.front || ""),
            back: String(f.back || ""),
            tag: String(f.tag || "Concept"),
          })),
          quiz: Array.isArray(obj.quiz)
            ? obj.quiz.slice(0, 6).map((q, i) => ({
                id: q.id || i + 1,
                question: String(q.question || ""),
                options: Array.isArray(q.options) ? q.options.map(String) : [],
                correctIndex: Number(q.correctIndex) || 0,
                explanation: String(q.explanation || ""),
              }))
            : [],
        },
      };
    },
    maxRetries: 1,
  });

  return { ...data, meta };
}

module.exports = {
  chunkText,
  ingestDocument,
  hybridSearch,
  queryKnowledgeBase,
  listDocuments,
  deleteDocument,
  generateFlashcardsAndQuiz,
};
