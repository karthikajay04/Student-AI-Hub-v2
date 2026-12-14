// Client-side AI Privacy & Permission Policy Engine

export const DEFAULT_IGNORE_PATTERNS = [
  ".env",
  ".env.*",
  "*.pem",
  "*.key",
  "*.p12",
  "id_rsa*",
  "secrets.*",
  "node_modules/**",
  ".git/**",
  "dist/**",
  "build/**",
  ".next/**",
  "coverage/**",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
];

export const TOOL_METADATA = [
  {
    id: "list_dir",
    label: "List directory",
    description: "Inspect non-blocked file and folder names inside a directory",
    risk: "low",
  },
  {
    id: "search_files",
    label: "Search files",
    description: "Search text matches across non-blocked files",
    risk: "low",
  },
  {
    id: "read_file",
    label: "Read file",
    description: "Read source code of an allowed file to analyze bugs",
    risk: "medium",
  },
  {
    id: "propose_edit",
    label: "Propose edit",
    description: "Stage a modified file in Diff Review (never writes until merged)",
    risk: "high",
  },
  {
    id: "create_file",
    label: "Create file",
    description: "Stage a new file in Diff Review (never writes until merged)",
    risk: "high",
  },
  {
    id: "delete_file",
    label: "Delete file",
    description: "Stage a file deletion in Diff Review (never deletes until merged)",
    risk: "high",
  },
];

export const DEFAULT_PERMISSIONS = {
  list_dir: "allow",
  search_files: "ask",
  read_file: "ask",
  propose_edit: "ask",
  create_file: "ask",
  delete_file: "ask",
};

export function normalizeRelPath(p = "") {
  return String(p || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
}

function globToRegex(pattern) {
  const clean = normalizeRelPath(pattern);
  if (!clean) return null;

  // Escape regex metacharacters except * and ?
  let expr = clean.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  // Convert globs using safe placeholders so single-* doesn't clobber **
  expr = expr
    .replace(/\*\*\//g, "__GLOBSTAR_SLASH__")
    .replace(/\*\*/g, "__GLOBSTAR__")
    .replace(/\*/g, "[^/]*")
    .replace(/\?/g, "[^/]")
    .replace(/__GLOBSTAR_SLASH__/g, "(?:.*/)?")
    .replace(/__GLOBSTAR__/g, ".*");

  // If pattern has no slash (e.g. ".env" or "*.pem"), match at root or any nested segment
  if (!clean.includes("/")) {
    return new RegExp(`(?:^|/)${expr}(?:/|$)`, "i");
  }
  return new RegExp(`^${expr}(?:/|$)`, "i");
}

/**
 * Hard privacy boundary check. Returns { blocked: boolean, reason: string }
 * Runs strictly on the client before any file name or content ever leaves the browser.
 */
export function checkPathPolicy(relPath, blockedPaths = [], ignorePatterns = DEFAULT_IGNORE_PATTERNS) {
  const norm = normalizeRelPath(relPath);
  if (!norm) return { blocked: false, reason: "" };

  // 1. Check explicit user-toggled blocked files or folders
  for (const bp of blockedPaths) {
    const cleanBp = normalizeRelPath(bp);
    if (!cleanBp) continue;
    if (norm === cleanBp || norm.startsWith(`${cleanBp}/`)) {
      return {
        blocked: true,
        reason: `Explicitly blocked by user (${cleanBp})`,
      };
    }
  }

  // 2. Check .aiignore glob patterns
  for (const pat of ignorePatterns) {
    const trimmed = String(pat || "").trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const regex = globToRegex(trimmed);
    if (regex && regex.test(norm)) {
      return {
        blocked: true,
        reason: `Matched ignore rule "${trimmed}"`,
      };
    }
  }

  return { blocked: false, reason: "" };
}

export function isPathBlocked(relPath, blockedPaths = [], ignorePatterns = DEFAULT_IGNORE_PATTERNS) {
  return checkPathPolicy(relPath, blockedPaths, ignorePatterns).blocked;
}

function storageKey(workspaceName) {
  return `code_studio_policy_v1:${workspaceName || "default"}`;
}

export function loadWorkspacePolicy(workspaceName) {
  try {
    const raw = localStorage.getItem(storageKey(workspaceName));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        permissions: { ...DEFAULT_PERMISSIONS, ...(parsed.permissions || {}) },
        blockedPaths: Array.isArray(parsed.blockedPaths) ? parsed.blockedPaths : [],
        ignorePatterns: Array.isArray(parsed.ignorePatterns)
          ? parsed.ignorePatterns
          : [...DEFAULT_IGNORE_PATTERNS],
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    permissions: { ...DEFAULT_PERMISSIONS },
    blockedPaths: [],
    ignorePatterns: [...DEFAULT_IGNORE_PATTERNS],
  };
}

export function saveWorkspacePolicy(workspaceName, policy) {
  try {
    localStorage.setItem(storageKey(workspaceName), JSON.stringify(policy));
  } catch {
    // ignore storage quota errors
  }
}
