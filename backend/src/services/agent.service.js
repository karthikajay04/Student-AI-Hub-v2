// src/services/agent.service.js
const db = require("../db");
const aiGateway = require("./aiGateway.service");
const ragService = require("./rag.service");
const { extractJSON } = require("../utils/structuredOutput");

const AGENT_TOOLS_SPEC = `
Available Tools:
1. search_knowledge_base
   - Args: { "query": "search query string", "topK": 5 }
   - Use when the user asks about their uploaded PDFs, notes, YouTube summaries, or study material.
2. list_roadmap_items
   - Args: {}
   - Use when the user asks about their current study roadmap or progress.
3. create_roadmap_item
   - Args: { "title": "Milestone title", "notes": "Short overview", "subTasks": ["Step 1", "Step 2"] }
   - Use when the user asks to add a topic, skill, or learning plan to their roadmap.
4. list_notes
   - Args: {}
   - Use when the user asks to check their saved notes or to-dos.
5. add_note
   - Args: { "title": "Note title", "content": "Note details" }
   - Use when the user asks to save a note, reminder, or to-do task.
`.trim();

async function executeTool(userId, toolName, args = {}) {
  const startedAt = Date.now();
  try {
    switch (toolName) {
      case "search_knowledge_base": {
        const query = String(args.query || "").trim();
        if (!query) return { ok: false, durationMs: 0, summary: "Missing query", data: [], observation: "Query is required." };
        const { chunks, retrievalMeta } = await ragService.hybridSearch({
          userId,
          query,
          topK: Math.min(Number(args.topK) || 5, 8),
        });
        const citations = chunks.map((c, i) => ({
          index: i + 1,
          documentId: c.document_id,
          title: c.document_title,
          sourceType: c.source_type,
          chunkIndex: c.chunk_index,
          rrfScore: Number(c.rrfScore.toFixed(4)),
          snippet: c.content.slice(0, 260),
        }));
        return {
          ok: true,
          durationMs: Date.now() - startedAt,
          summary: `Found ${chunks.length} relevant chunks (vector: ${retrievalMeta.vectorCandidates}, keyword: ${retrievalMeta.keywordCandidates}).`,
          citations,
          observation: chunks.length
            ? chunks
                .map(
                  (c, i) =>
                    `[${i + 1}] "${c.document_title}" (${c.source_type}): ${c.content.slice(0, 450)}`
                )
                .join("\n\n")
            : "No matching documents found in user's Knowledge Base.",
        };
      }

      case "list_roadmap_items": {
        const res = await db.query(
          `SELECT id, title, notes FROM roadmap_items WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`,
          [userId]
        );
        return {
          ok: true,
          durationMs: Date.now() - startedAt,
          summary: `Retrieved ${res.rows.length} roadmap items.`,
          observation: res.rows.length
            ? res.rows.map((r) => `- #${r.id}: ${r.title}`).join("\n")
            : "User has no roadmap items yet.",
        };
      }

      case "create_roadmap_item": {
        const title = String(args.title || "").trim();
        const notes = String(args.notes || "").trim();
        const subTasks = Array.isArray(args.subTasks) ? args.subTasks.map(String).slice(0, 8) : [];
        if (!title) return { ok: false, durationMs: 0, summary: "Missing title", observation: "Title is required." };

        const itemRes = await db.query(
          `INSERT INTO roadmap_items (user_id, title, notes, expanded) VALUES ($1, $2, $3, TRUE) RETURNING id, title`,
          [userId, title.slice(0, 255), notes]
        );
        const item = itemRes.rows[0];
        for (const st of subTasks) {
          await db.query(
            `INSERT INTO roadmap_subtasks (item_id, text) VALUES ($1, $2)`,
            [item.id, st.slice(0, 300)]
          );
        }
        return {
          ok: true,
          durationMs: Date.now() - startedAt,
          summary: `Created roadmap item "${item.title}" with ${subTasks.length} subtasks.`,
          observation: `Successfully created roadmap item #${item.id} ("${item.title}") with ${subTasks.length} subtasks.`,
        };
      }

      case "list_notes": {
        const res = await db.query(
          `SELECT id, title, content FROM notes WHERE user_id = $1 ORDER BY id DESC LIMIT 10`,
          [userId]
        );
        return {
          ok: true,
          durationMs: Date.now() - startedAt,
          summary: `Retrieved ${res.rows.length} notes.`,
          observation: res.rows.length
            ? res.rows.map((n) => `- ${n.title}: ${n.content.slice(0, 140)}`).join("\n")
            : "User has no saved notes yet.",
        };
      }

      case "add_note": {
        const title = String(args.title || "AI Study Note").trim();
        const content = String(args.content || "").trim();
        if (!content) return { ok: false, durationMs: 0, summary: "Missing content", observation: "Content is required." };
        const res = await db.query(
          `INSERT INTO notes (user_id, title, content) VALUES ($1, $2, $3) RETURNING id, title`,
          [userId, title.slice(0, 255), content]
        );
        return {
          ok: true,
          durationMs: Date.now() - startedAt,
          summary: `Saved note "${res.rows[0].title}".`,
          observation: `Successfully saved note #${res.rows[0].id} titled "${res.rows[0].title}".`,
        };
      }

      default:
        return {
          ok: false,
          durationMs: Date.now() - startedAt,
          summary: `Unknown tool: ${toolName}`,
          observation: `Tool "${toolName}" does not exist.`,
        };
    }
  } catch (err) {
    return {
      ok: false,
      durationMs: Date.now() - startedAt,
      summary: `Tool "${toolName}" unavailable (${err.message.slice(0, 80)})`,
      observation: `Tool "${toolName}" failed: ${err.message}. Inform the user or answer directly without this tool.`,
    };
  }
}

/**
 * ReAct Tool-Calling Agent Loop (max 4 steps) with sliding-window conversation memory.
 */
async function runAgent({ userId, message, history = [], service = "gemini", maxSteps = 4 }) {
  const trace = [];
  const allCitations = [];
  const scratchpad = [];

  const historyBlock = Array.isArray(history)
    ? history
        .slice(-6)
        .map((m) => {
          const role = m.role === "assistant" || m.sender === "bot" ? "Assistant" : "User";
          const text = String(m.content || m.text || "").trim().slice(0, 1200);
          return text ? `${role}: ${text}` : "";
        })
        .filter(Boolean)
        .join("\n")
    : "";

  const systemPrompt = `
You are the Student AI Hub Agent. You can answer directly OR invoke tools to search the user's Knowledge Base, manage their Study Roadmap, or save Notes.

${AGENT_TOOLS_SPEC}

Respond ONLY with valid JSON in ONE of these two formats:
1. To call a tool:
   {"action": "tool", "thought": "why I need this tool", "tool": "<tool_name>", "args": { ... }}
2. To give the final answer to the user:
   {"action": "final", "thought": "short reasoning", "answer": "your clear markdown response (cite Knowledge Base sources inline as [1], [2] if used)"}
`.trim();

  for (let step = 1; step <= maxSteps; step++) {
    const prompt = [
      historyBlock ? `Recent Conversation:\n${historyBlock}\n` : "",
      `User Request:\n${message}`,
      scratchpad.length
        ? `\nPrevious Tool Steps:\n${scratchpad.join("\n\n")}\n\nNow decide the next tool call or produce the final answer.`
        : "\nDecide whether to call a tool or produce the final answer directly.",
    ]
      .filter(Boolean)
      .join("\n");

    const llmRes = await aiGateway.generate({
      prompt,
      systemPrompt,
      service,
      userId,
      endpoint: "agent_step",
      useCache: false,
    });

    let decision;
    try {
      decision = extractJSON(llmRes.text);
    } catch {
      // If the model returned plain prose instead of JSON, treat it as final answer
      return {
        answer: llmRes.text,
        trace,
        citations: allCitations,
        meta: llmRes.meta,
      };
    }

    if (decision.action === "tool" && decision.tool) {
      const toolResult = await executeTool(userId, decision.tool, decision.args || {});
      if (toolResult.citations?.length) {
        allCitations.push(...toolResult.citations);
      }

      trace.push({
        step,
        thought: decision.thought || "",
        tool: decision.tool,
        args: decision.args || {},
        ok: toolResult.ok,
        summary: toolResult.summary,
        durationMs: toolResult.durationMs || 0,
      });

      scratchpad.push(
        `Step ${step} Tool: ${decision.tool}(${JSON.stringify(decision.args || {})})\nObservation:\n${toolResult.observation}`
      );
      continue;
    }

    return {
      answer: decision.answer || llmRes.text,
      trace,
      citations: allCitations,
      meta: llmRes.meta,
    };
  }

  // Fallback synthesis if maxSteps reached
  const finalRes = await aiGateway.generate({
    prompt: `User Request: ${message}\n\nTool Observations:\n${scratchpad.join("\n\n")}\n\nProvide a concise, helpful final answer citing sources [1], [2] if applicable.`,
    systemPrompt: "You are a helpful Student AI Hub assistant.",
    service,
    userId,
    endpoint: "agent_final",
    useCache: false,
  });

  return {
    answer: finalRes.text,
    trace,
    citations: allCitations,
    meta: finalRes.meta,
  };
}

module.exports = { runAgent, executeTool };
