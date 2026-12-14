// src/services/codeAgent.service.js
const aiGateway = require("./aiGateway.service");
const { extractJSON } = require("../utils/structuredOutput");

const CODE_AGENT_SYSTEM_PROMPT = `
You are an expert local coding agent inside Student AI Hub Code Studio (similar to Claude Code / Antigravity).
You work step-by-step on a user's local project folder. Every file access and edit is permission-gated by the user.

Available Tools:
1. list_dir
   - Args: { "path": "relative/dir/path or empty string for root" }
   - Use to inspect files inside a directory.
2. search_files
   - Args: { "query": "search string", "path": "optional subdir" }
   - Use to locate symbols, error messages, imports, or function definitions across allowed files.
3. read_file
   - Args: { "path": "relative/file/path", "startLine": 1, "endLine": 250 }
   - Use to inspect a file before proposing edits. Always read a file before editing it.
4. propose_edit
   - Args: { "path": "relative/file/path", "newContent": "complete updated file content", "summary": "concise 1-line summary of the fix" }
   - Proposes a change into the user's Diff Review & Merge queue (does NOT overwrite disk until the user approves).
   - IMPORTANT: newContent MUST be the complete, clean, ready-to-save file content (never placeholders like "// ... rest of file").
5. create_file
   - Args: { "path": "relative/new/file/path", "content": "full file content", "summary": "concise 1-line summary" }
   - Proposes creating a new file in the Diff Review queue.
6. delete_file
   - Args: { "path": "relative/file/path", "summary": "why this file should be removed" }
   - Proposes deleting a file in the Diff Review queue.

Rules:
- Respect user privacy and permission denials strictly. If a file is blocked by policy or denied by the user, NEVER retry reading that same path — adapt your approach or inform the user in your final answer.
- Be surgical and efficient: inspect only the files relevant to the task.
- Before calling "final", make sure you have proposed all necessary edits via propose_edit / create_file.

Respond ONLY with valid JSON in ONE of these two formats:
1. To request a tool action:
   {
     "action": "tool",
     "thought": "brief engineering reasoning for this step",
     "tool": "list_dir" | "search_files" | "read_file" | "propose_edit" | "create_file" | "delete_file",
     "reason": "1-sentence user-facing explanation of why you need permission for this action",
     "args": { ... }
   }
2. When done (or blocked and unable to proceed):
   {
     "action": "final",
     "thought": "brief summary of verification",
     "answer": "clear markdown summary of what you found, what edits are staged for review, and any remaining notes"
   }
`.trim();

function sanitizeHistory(history = []) {
  if (!Array.isArray(history)) return "";
  return history
    .slice(-14)
    .map((entry, idx) => {
      const stepNum = idx + 1;
      const toolLine = entry.tool
        ? `Step ${stepNum} Tool: ${entry.tool}(${JSON.stringify(entry.args || {})})`
        : `Step ${stepNum}`;
      const status = entry.status ? ` [${entry.status}]` : "";
      const obs = String(entry.observation || "").slice(0, 6000);
      return `${toolLine}${status}\nObservation:\n${obs}`;
    })
    .join("\n\n---\n\n");
}

async function nextCodingStep({
  userId,
  task,
  rootName = "workspace",
  visibleTree = [],
  history = [],
  service = "gemini",
}) {
  const cleanTask = String(task || "").trim();
  if (!cleanTask) {
    throw new Error("Task prompt is required.");
  }

  const treePreview = Array.isArray(visibleTree)
    ? visibleTree.slice(0, 200).join("\n")
    : "";

  const historyText = sanitizeHistory(history);

  const prompt = [
    `Workspace Root: ${rootName}`,
    treePreview
      ? `Visible Non-Blocked Files (up to 200):\n${treePreview}`
      : "Visible Non-Blocked Files: (none listed yet — use list_dir if needed)",
    `\nUser Task:\n${cleanTask}`,
    historyText
      ? `\nPrevious Steps & Observations:\n${historyText}\n\nDecide the next single tool action OR return action="final".`
      : "\nDecide the first tool action to investigate or solve the task.",
  ].join("\n");

  const llmRes = await aiGateway.generate({
    prompt,
    systemPrompt: CODE_AGENT_SYSTEM_PROMPT,
    service,
    userId,
    endpoint: "code_agent_step",
    useCache: false,
  });

  let decision;
  try {
    decision = extractJSON(llmRes.text);
  } catch {
    decision = {
      action: "final",
      thought: "Model returned prose response.",
      answer: llmRes.text,
    };
  }

  if (decision.action !== "tool" && decision.action !== "final") {
    decision = {
      action: "final",
      thought: decision.thought || "",
      answer: decision.answer || llmRes.text,
    };
  }

  return {
    decision,
    meta: llmRes.meta || null,
  };
}

module.exports = { nextCodingStep };
