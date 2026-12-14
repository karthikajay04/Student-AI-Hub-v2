// src/services/scaleSimulator.service.js
// Deterministic, sub-2ms System Design graph analyzer for 50k RPS stress testing.

/**
 * Evaluates a System Design architecture graph ({ nodes, edges }) against
 * real high-scale production invariants (SPOF, DB saturation, async buffering, CDN).
 */
function simulateArchitectureScale(diagram = { nodes: [], edges: [] }, targetRps = 50000) {
  const nodes = Array.isArray(diagram?.nodes) ? diagram.nodes : [];
  const edges = Array.isArray(diagram?.edges) ? diagram.edges : [];

  if (nodes.length === 0) {
    return {
      targetRps,
      maxSafeRps: 0,
      estimatedP99Ms: 0,
      healthScore: 0,
      passed: false,
      nodeAlerts: {},
      findings: [
        {
          severity: "critical",
          title: "Empty Architecture Canvas",
          detail: "Add components (Load Balancer, API Server, Redis Cache, Database) and connect them before simulating.",
        },
      ],
    };
  }

  const byType = (t) => nodes.filter((n) => n.type === t);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const nodeAlerts = {}; // nodeId -> [{ severity, message }]
  const findings = [];

  const addNodeAlert = (nodeId, severity, message) => {
    if (!nodeAlerts[nodeId]) nodeAlerts[nodeId] = [];
    nodeAlerts[nodeId].push({ severity, message });
  };

  const hasLB = byType("lb").length > 0;
  const hasAPI = byType("api").length > 0;
  const hasCache = byType("cache").length > 0;
  const hasDB = byType("db").length > 0;
  const hasQueue = byType("queue").length > 0;
  const hasCDN = byType("cdn").length > 0;

  let score = 100;
  let maxSafeRps = 80000;
  let p99Ms = 28;

  // 1. Check API Server presence
  if (!hasAPI) {
    score -= 35;
    maxSafeRps = Math.min(maxSafeRps, 1000);
    p99Ms += 250;
    findings.push({
      severity: "critical",
      title: "Missing Application / API Tier",
      detail: "No API Server nodes found to process business logic or terminate requests.",
    });
  }

  // 2. Load Balancer SPOF check
  if (hasAPI && !hasLB) {
    score -= 22;
    maxSafeRps = Math.min(maxSafeRps, 6000);
    p99Ms += 140;
    for (const api of byType("api")) {
      addNodeAlert(api.id, "critical", "No Load Balancer upstream — horizontal scaling blocked");
    }
    findings.push({
      severity: "critical",
      title: "Single Point of Failure (No Load Balancer)",
      detail: `Without a Load Balancer distributing traffic across stateless API replicas, ${targetRps.toLocaleString()} RPS saturates a single node.`,
    });
  }

  // 3. Database Read Saturation check (No Redis Cache)
  if (hasDB && !hasCache) {
    score -= 22;
    maxSafeRps = Math.min(maxSafeRps, 8500);
    p99Ms += 185;
    for (const dbNode of byType("db")) {
      addNodeAlert(dbNode.id, "critical", "Direct DB hits at 50k RPS — add Redis Cache-Aside");
    }
    findings.push({
      severity: "critical",
      title: "Database Bottleneck (Missing Cache Layer)",
      detail: "Every read hits primary storage directly. Adding a Redis Cache-Aside layer absorbs 85-95% of read QPS.",
    });
  }

  // 4. Async Write Burst Buffering (Message Queue)
  if (hasAPI && hasDB && !hasQueue) {
    score -= 12;
    maxSafeRps = Math.min(maxSafeRps, 28000);
    p99Ms += 65;
    for (const api of byType("api")) {
      addNodeAlert(api.id, "warning", "Synchronous write spikes — consider Kafka/Queue buffering");
    }
    findings.push({
      severity: "warning",
      title: "No Async Queue for Write Spikes / Fan-out",
      detail: "Traffic spikes will queue on API threads. Add a Message Queue (Kafka/SQS) to decouple slow writes and background fan-out.",
    });
  }

  // 5. Edge Caching (CDN)
  if (!hasCDN) {
    score -= 6;
    p99Ms += 30;
    findings.push({
      severity: "info",
      title: "Consider a CDN at the Edge",
      detail: "Serving static assets or cacheable GET responses via a CDN reduces origin bandwidth and global latency.",
    });
  }

  // 6. Disconnected / Orphan Node Check
  const connectedIds = new Set();
  for (const e of edges) {
    if (nodeMap.has(e.from)) connectedIds.add(e.from);
    if (nodeMap.has(e.to)) connectedIds.add(e.to);
  }
  const orphans = nodes.filter((n) => !connectedIds.has(n.id));
  if (nodes.length > 1 && orphans.length > 0) {
    score -= Math.min(18, orphans.length * 6);
    for (const o of orphans) {
      addNodeAlert(o.id, "warning", "Disconnected component — wire into request flow");
    }
    findings.push({
      severity: "warning",
      title: `${orphans.length} Disconnected Component(s)`,
      detail: `Connect ${orphans.map((o) => o.label).join(", ")} into the data flow so traffic actually routes through them.`,
    });
  }

  const healthScore = Math.max(0, Math.min(100, Math.round(score)));

  if (findings.length === 0) {
    findings.push({
      severity: "ok",
      title: "Architecture Passes 50k RPS Stress Test",
      detail: "Load balancing, cache-aside read offload, async queue decoupling, and edge CDN are all properly wired.",
    });
  }

  return {
    targetRps,
    maxSafeRps,
    estimatedP99Ms: p99Ms,
    healthScore,
    passed: maxSafeRps >= targetRps && healthScore >= 75,
    nodeAlerts,
    findings,
  };
}

module.exports = { simulateArchitectureScale };
