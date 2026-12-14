// Local Folder Access via File System Access API (Chrome/Edge) with read-only fallback

import { normalizeRelPath } from "./aiPermissions";

const MAX_READ_BYTES = 512 * 1024; // 512 KB text limit
const HARD_SKIP_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", "__pycache__"]);

const BINARY_EXTENSIONS = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "ico", "bmp", "svgz",
  "pdf", "zip", "tar", "gz", "7z", "rar", "woff", "woff2", "ttf", "eot",
  "mp3", "mp4", "wav", "avi", "mov", "exe", "dll", "so", "dylib", "wasm",
]);

export function supportsFileSystemAccess() {
  return typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";
}

function isLikelyBinary(path) {
  const ext = String(path).split(".").pop()?.toLowerCase() || "";
  return BINARY_EXTENSIONS.has(ext);
}

/**
 * Recursively scan a FileSystemDirectoryHandle into a tree structure.
 * Skips heavy build/vendor folders during initial scan to keep UI instant.
 */
async function scanDirectoryHandle(dirHandle, prefix = "", depth = 0, maxDepth = 6) {
  const children = [];
  if (depth > maxDepth) return children;

  const entries = [];
  for await (const [name, handle] of dirHandle.entries()) {
    entries.push({ name, handle });
  }

  entries.sort((a, b) => {
    if (a.handle.kind !== b.handle.kind) {
      return a.handle.kind === "directory" ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });

  for (const { name, handle } of entries) {
    const relPath = prefix ? `${prefix}/${name}` : name;
    if (handle.kind === "directory") {
      const skipped = HARD_SKIP_DIRS.has(name);
      const subChildren = skipped
        ? []
        : await scanDirectoryHandle(handle, relPath, depth + 1, maxDepth);
      children.push({
        name,
        path: relPath,
        kind: "directory",
        skipped,
        children: subChildren,
      });
    } else {
      children.push({
        name,
        path: relPath,
        kind: "file",
      });
    }
  }
  return children;
}

export async function pickWorkspaceDirectory() {
  if (!supportsFileSystemAccess()) {
    throw new Error("File System Access API is not supported in this browser. Use Chrome or Edge, or use the read-only folder picker.");
  }
  const rootHandle = await window.showDirectoryPicker({ mode: "readwrite" });
  const tree = await scanDirectoryHandle(rootHandle);
  return {
    mode: "readwrite",
    rootName: rootHandle.name,
    rootHandle,
    fallbackFiles: null,
    tree,
  };
}

export async function refreshWorkspaceTree(workspace) {
  if (!workspace) return null;
  if (workspace.mode === "readwrite" && workspace.rootHandle) {
    const tree = await scanDirectoryHandle(workspace.rootHandle);
    return { ...workspace, tree };
  }
  return workspace;
}

/**
 * Build a read-only workspace from `<input type="file" webkitdirectory />` FileList.
 */
export function buildFallbackWorkspace(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return null;

  const firstRel = files[0].webkitRelativePath || files[0].name;
  const rootName = firstRel.includes("/") ? firstRel.split("/")[0] : "workspace";
  const fileMap = new Map();
  const rootChildren = [];

  const insertPath = (parts, fullPath) => {
    let list = rootChildren;
    for (let i = 0; i < parts.length; i++) {
      const name = parts[i];
      const isLast = i === parts.length - 1;
      const curPath = parts.slice(0, i + 1).join("/");
      let existing = list.find((n) => n.name === name);
      if (!existing) {
        existing = isLast
          ? { name, path: curPath, kind: "file" }
          : { name, path: curPath, kind: "directory", children: [] };
        list.push(existing);
      }
      if (!isLast) list = existing.children;
    }
  };

  for (const f of files) {
    const raw = f.webkitRelativePath || f.name;
    const stripped = raw.startsWith(`${rootName}/`) ? raw.slice(rootName.length + 1) : raw;
    const parts = stripped.split("/").filter(Boolean);
    if (!parts.length) continue;
    if (parts.some((seg) => HARD_SKIP_DIRS.has(seg))) continue;
    const relPath = parts.join("/");
    fileMap.set(relPath, f);
    insertPath(parts, relPath);
  }

  return {
    mode: "readonly",
    rootName,
    rootHandle: null,
    fallbackFiles: fileMap,
    tree: rootChildren,
  };
}

export function flattenVisibleFiles(tree = [], isBlockedFn) {
  const result = [];
  const walk = (nodes) => {
    for (const node of nodes) {
      if (isBlockedFn && isBlockedFn(node.path)) continue;
      if (node.kind === "file") {
        result.push(node.path);
      } else if (node.children?.length) {
        walk(node.children);
      }
    }
  };
  walk(tree);
  return result;
}

async function resolveFileHandle(rootHandle, relPath, create = false) {
  const parts = normalizeRelPath(relPath).split("/").filter(Boolean);
  if (!parts.length) throw new Error("Invalid file path.");

  let dir = rootHandle;
  for (let i = 0; i < parts.length - 1; i++) {
    dir = await dir.getDirectoryHandle(parts[i], { create });
  }
  return dir.getFileHandle(parts[parts.length - 1], { create });
}

export async function listDirectoryEntries(workspace, relDirPath = "", isBlockedFn) {
  const cleanDir = normalizeRelPath(relDirPath);
  const findNodes = (nodes, target) => {
    if (!target) return nodes;
    for (const n of nodes) {
      if (n.kind === "directory" && n.path === target) return n.children || [];
      if (n.kind === "directory" && target.startsWith(`${n.path}/`)) {
        return findNodes(n.children || [], target);
      }
    }
    return null;
  };

  const nodes = findNodes(workspace?.tree || [], cleanDir);
  if (!nodes) return { ok: false, error: `Directory not found: ${cleanDir || "/"}` };

  const visible = nodes
    .filter((n) => !(isBlockedFn && isBlockedFn(n.path)))
    .map((n) => (n.kind === "directory" ? `${n.path}/` : n.path));

  return { ok: true, entries: visible };
}

export async function readWorkspaceFile(workspace, relPath, { startLine, endLine } = {}) {
  const clean = normalizeRelPath(relPath);
  if (isLikelyBinary(clean)) {
    return { ok: false, error: `Skipped binary file: ${clean}` };
  }

  let file;
  if (workspace.mode === "readwrite" && workspace.rootHandle) {
    try {
      const handle = await resolveFileHandle(workspace.rootHandle, clean, false);
      file = await handle.getFile();
    } catch {
      return { ok: false, error: `File not found: ${clean}` };
    }
  } else if (workspace.fallbackFiles) {
    file = workspace.fallbackFiles.get(clean);
    if (!file) return { ok: false, error: `File not found: ${clean}` };
  } else {
    return { ok: false, error: "No workspace is open." };
  }

  if (file.size > MAX_READ_BYTES) {
    return {
      ok: false,
      error: `File "${clean}" is too large (${Math.round(file.size / 1024)} KB > 512 KB limit).`,
    };
  }

  const fullText = await file.text();
  const lines = fullText.split("\n");
  const totalLines = lines.length;

  if (startLine || endLine) {
    const s = Math.max(1, Number(startLine) || 1);
    const e = Math.min(totalLines, Number(endLine) || totalLines);
    const slice = lines
      .slice(s - 1, e)
      .map((line, i) => `${s + i}: ${line}`)
      .join("\n");
    return { ok: true, content: fullText, numberedSlice: slice, totalLines, startLine: s, endLine: e };
  }

  return { ok: true, content: fullText, totalLines };
}

export async function writeWorkspaceFile(workspace, relPath, content) {
  const clean = normalizeRelPath(relPath);
  if (workspace.mode !== "readwrite" || !workspace.rootHandle) {
    throw new Error("Workspace is read-only. Download the patched file or reopen in Chrome/Edge.");
  }
  const handle = await resolveFileHandle(workspace.rootHandle, clean, true);
  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
  return { ok: true, path: clean };
}

export async function deleteWorkspaceFile(workspace, relPath) {
  const clean = normalizeRelPath(relPath);
  if (workspace.mode !== "readwrite" || !workspace.rootHandle) {
    throw new Error("Workspace is read-only.");
  }
  const parts = clean.split("/").filter(Boolean);
  if (!parts.length) throw new Error("Invalid file path.");
  let dir = workspace.rootHandle;
  for (let i = 0; i < parts.length - 1; i++) {
    dir = await dir.getDirectoryHandle(parts[i], { create: false });
  }
  await dir.removeEntry(parts[parts.length - 1]);
  return { ok: true, path: clean };
}

export async function searchWorkspaceFiles(workspace, query, isBlockedFn, { subPath = "", maxResults = 30 } = {}) {
  const needle = String(query || "").trim().toLowerCase();
  if (!needle) return { ok: false, error: "Search query is empty." };

  const cleanSub = normalizeRelPath(subPath);
  const files = flattenVisibleFiles(workspace?.tree || [], isBlockedFn).filter(
    (p) => (!cleanSub || p.startsWith(`${cleanSub}/`) || p === cleanSub) && !isLikelyBinary(p)
  );

  const matches = [];
  for (const relPath of files) {
    if (matches.length >= maxResults) break;
    const res = await readWorkspaceFile(workspace, relPath);
    if (!res.ok) continue;
    const lines = res.content.split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(needle)) {
        matches.push({
          path: relPath,
          line: i + 1,
          text: lines[i].trim().slice(0, 180),
        });
        if (matches.length >= maxResults) break;
      }
    }
  }

  return { ok: true, matches, searchedFiles: files.length };
}

export function downloadPatchedFile(filename, content) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.split("/").pop() || "patched.txt";
  a.click();
  URL.revokeObjectURL(url);
}
