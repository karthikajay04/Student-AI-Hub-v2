// frontend/src/utils/codeSandbox.js
// Executes candidate JavaScript code inside an isolated Blob Web Worker with a hard timeout
// so infinite loops never freeze the browser main thread.

const WORKER_SCRIPT = `
function deepEqual(a, b) {
  if (a === b) return true;
  if (a == null || b == null || typeof a !== typeof b) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  if (typeof a === "object") {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (const k of ka) {
      if (!deepEqual(a[k], b[k])) return false;
    }
    return true;
  }
  return false;
}

self.onmessage = function(e) {
  const { code, functionName, testCases } = e.data;
  try {
    if (!/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(String(functionName || ""))) {
      self.postMessage({ ok: false, error: "Invalid target function identifier." });
      return;
    }
    // Shadow network & worker-escape APIs inside execution scope
    const factory = new Function(
      "fetch",
      "XMLHttpRequest",
      "WebSocket",
      "EventSource",
      "importScripts",
      "indexedDB",
      code + "\\n; return typeof " + functionName + " === 'function' ? " + functionName + " : null;"
    );
    const fn = factory(undefined, undefined, undefined, undefined, undefined, undefined);
    if (!fn) {
      self.postMessage({
        ok: false,
        error: "Function '" + functionName + "' was not found. Keep the starter function name intact."
      });
      return;
    }

    const cases = testCases.map((tc, idx) => {
      const t0 = performance.now();
      try {
        const clonedArgs = JSON.parse(JSON.stringify(tc.args));
        const actual = fn(...clonedArgs);
        const runtimeMs = Number((performance.now() - t0).toFixed(2));
        const passed = deepEqual(actual, tc.expected);
        return {
          index: idx + 1,
          label: tc.label || ("Test #" + (idx + 1)),
          hidden: Boolean(tc.hidden),
          passed,
          runtimeMs,
          expected: tc.hidden ? "[hidden]" : tc.expected,
          actual: tc.hidden && !passed ? "[hidden mismatch]" : actual,
          error: null,
        };
      } catch (err) {
        return {
          index: idx + 1,
          label: tc.label || ("Test #" + (idx + 1)),
          hidden: Boolean(tc.hidden),
          passed: false,
          runtimeMs: Number((performance.now() - t0).toFixed(2)),
          expected: tc.hidden ? "[hidden]" : tc.expected,
          actual: null,
          error: err.message || String(err),
        };
      }
    });

    const passedCount = cases.filter((c) => c.passed).length;
    self.postMessage({
      ok: true,
      passed: passedCount,
      total: cases.length,
      totalRuntimeMs: Number(cases.reduce((s, c) => s + c.runtimeMs, 0).toFixed(2)),
      cases,
    });
  } catch (err) {
    self.postMessage({ ok: false, error: "Syntax / Runtime Error: " + (err.message || String(err)) });
  }
};
`;

/**
 * Runs candidate JS code against visible & hidden test cases with a strict 2000ms timeout.
 */
export function runCodeInSandbox({ code, functionName, testCases = [], timeoutMs = 2000 }) {
  return new Promise((resolve) => {
    if (!functionName || !testCases.length) {
      resolve({
        ok: false,
        error: "No automated test cases attached to this custom problem (AI will review your code directly).",
      });
      return;
    }

    const blob = new Blob([WORKER_SCRIPT], { type: "application/javascript" });
    const workerUrl = URL.createObjectURL(blob);
    const worker = new Worker(workerUrl);

    const cleanup = () => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(workerUrl);
    };

    const timer = setTimeout(() => {
      cleanup();
      resolve({
        ok: false,
        error: `Execution timed out after ${timeoutMs}ms (possible infinite loop or O(2^n) blowup).`,
      });
    }, timeoutMs);

    worker.onmessage = (e) => {
      cleanup();
      resolve(e.data);
    };

    worker.onerror = (err) => {
      cleanup();
      resolve({ ok: false, error: err.message || "Sandbox execution failed." });
    };

    worker.postMessage({ code, functionName, testCases });
  });
}
