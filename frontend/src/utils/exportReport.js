// frontend/src/utils/exportReport.js

export function downloadMarkdown(filename, content) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".md") ? filename : `${filename}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtmlTitle(s = "") {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function printHtmlDocument(title, bodyHtml) {
  const safeTitle = escapeHtmlTitle(title);
  const win = window.open("", "_blank", "width=900,height=1000");
  if (!win) {
    window.print();
    return;
  }
  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #111827;
      max-width: 820px;
      margin: 0 auto;
      padding: 36px 42px;
      line-height: 1.5;
      font-size: 13.5px;
    }
    h1 { font-size: 24px; margin: 0 0 4px; color: #0f172a; }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 4px; margin: 18px 0 8px; color: #1e293b; }
    h3 { font-size: 14px; margin: 10px 0 2px; color: #0f172a; }
    p { margin: 4px 0; }
    ul { margin: 4px 0 8px; padding-left: 18px; }
    li { margin-bottom: 3px; }
    .meta { color: #475569; font-size: 12.5px; margin-bottom: 12px; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .chip { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 4px; padding: 2px 8px; font-size: 12px; }
    @media print {
      body { padding: 18px 24px; }
    }
  </style>
</head>
<body>
  ${bodyHtml}
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`);
  win.document.close();
}

export function formatScorecardMarkdown(session) {
  const sc = session?.scorecard;
  if (!sc) return "";
  const dims = Object.entries(sc.dimensions || {})
    .map(([k, v]) => `- **${k}:** ${v}/100`)
    .join("\n");
  return [
    `# Interview Hiring Scorecard — ${String(session.company || "").toUpperCase()} (${session.role})`,
    `**Mode:** ${session.mode} | **Verdict:** ${sc.verdict} (${sc.overallScore}/100) | **Hints Used:** ${session.hints_used || 0}`,
    "",
    "## Executive Summary",
    sc.summary || "",
    "",
    "## Dimension Scores",
    dims,
    "",
    "## Strengths",
    ...(sc.strengths || []).map((s) => `- ${s}`),
    "",
    "## Weak Spots",
    ...(sc.weakSpots || []).map((s) => `- ${s}`),
    "",
    "## Revision Action Plan",
    ...(sc.revisionPlan || []).map((s) => `- ${s}`),
  ].join("\n");
}
