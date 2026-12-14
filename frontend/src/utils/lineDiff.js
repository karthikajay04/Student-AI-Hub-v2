// Pure-JS LCS Line Diff Engine (Unified & Side-by-Side)

/**
 * Computes line-by-line diff rows between oldText and newText.
 * Returns { rows: Array<{ type: 'equal'|'add'|'remove', oldLine, newLine, text }>, added, removed }
 */
export function computeLineDiff(oldText = "", newText = "") {
  const a = oldText === "" ? [] : String(oldText).split("\n");
  const b = newText === "" ? [] : String(newText).split("\n");

  const n = a.length;
  const m = b.length;

  // Guard against huge files (O(n*m) memory): fall back to simple prefix/suffix diff above 1500 lines
  if (n * m > 1_800_000) {
    return computeSimpleFallbackDiff(a, b);
  }

  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const rows = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;

  while (i < n && j < m) {
    if (a[i] === b[j]) {
      rows.push({ type: "equal", oldLine: i + 1, newLine: j + 1, text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: "remove", oldLine: i + 1, newLine: null, text: a[i] });
      removed++;
      i++;
    } else {
      rows.push({ type: "add", oldLine: null, newLine: j + 1, text: b[j] });
      added++;
      j++;
    }
  }

  while (i < n) {
    rows.push({ type: "remove", oldLine: i + 1, newLine: null, text: a[i] });
    removed++;
    i++;
  }

  while (j < m) {
    rows.push({ type: "add", oldLine: null, newLine: j + 1, text: b[j] });
    added++;
    j++;
  }

  return { rows, added, removed };
}

function computeSimpleFallbackDiff(a, b) {
  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) {
    prefix++;
  }
  let suffix = 0;
  while (
    suffix < a.length - prefix &&
    suffix < b.length - prefix &&
    a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  ) {
    suffix++;
  }

  const rows = [];
  for (let i = 0; i < prefix; i++) {
    rows.push({ type: "equal", oldLine: i + 1, newLine: i + 1, text: a[i] });
  }
  let removed = 0;
  for (let i = prefix; i < a.length - suffix; i++) {
    rows.push({ type: "remove", oldLine: i + 1, newLine: null, text: a[i] });
    removed++;
  }
  let added = 0;
  for (let j = prefix; j < b.length - suffix; j++) {
    rows.push({ type: "add", oldLine: null, newLine: j + 1, text: b[j] });
    added++;
  }
  for (let k = 0; k < suffix; k++) {
    const oi = a.length - suffix + k;
    const ni = b.length - suffix + k;
    rows.push({ type: "equal", oldLine: oi + 1, newLine: ni + 1, text: a[oi] });
  }
  return { rows, added, removed };
}

/**
 * Pairs unified diff rows into side-by-side left/right rows.
 */
export function buildSideBySideRows(rows = []) {
  const pairs = [];
  let idx = 0;
  while (idx < rows.length) {
    const r = rows[idx];
    if (r.type === "equal") {
      pairs.push({ left: r, right: r });
      idx++;
      continue;
    }
    const removes = [];
    const adds = [];
    while (idx < rows.length && rows[idx].type !== "equal") {
      if (rows[idx].type === "remove") removes.push(rows[idx]);
      else adds.push(rows[idx]);
      idx++;
    }
    const maxLen = Math.max(removes.length, adds.length);
    for (let k = 0; k < maxLen; k++) {
      pairs.push({ left: removes[k] || null, right: adds[k] || null });
    }
  }
  return pairs;
}
