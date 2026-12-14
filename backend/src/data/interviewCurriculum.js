// src/data/interviewCurriculum.js

const DSA_MODULES = [
  {
    id: "dsa-arrays-hashing",
    order: 1,
    track: "dsa",
    title: "Arrays & Hashing",
    difficulty: "Easy → Medium",
    keyPatterns: ["Frequency Maps", "Prefix Sums", "O(1) Lookup Sets", "Bucket Sort"],
    problems: [
      { id: "two-sum", title: "Two Sum", difficulty: "Easy", pattern: "Hash Map" },
      { id: "group-anagrams", title: "Group Anagrams", difficulty: "Medium", pattern: "Canonical Key" },
      { id: "top-k-frequent", title: "Top K Frequent Elements", difficulty: "Medium", pattern: "Bucket Sort / Heap" },
      { id: "subarray-sum-k", title: "Subarray Sum Equals K", difficulty: "Medium", pattern: "Prefix Sum + Map" },
    ],
    gatekeeper: {
      title: "Longest Consecutive Sequence",
      prompt:
        "Given an unsorted array of integers nums, return the length of the longest consecutive elements sequence in O(n) time without sorting.",
      expectedComplexity: "Time O(n), Space O(n) using a HashSet and only expanding from sequence starts (num - 1 not in set).",
      edgeCases: ["Empty array", "Duplicate elements", "Negative numbers", "Single element"],
      functionName: "longestConsecutive",
      testCases: [
        { args: [[100, 4, 200, 1, 3, 2]], expected: 4, label: "Standard unsorted", hidden: false },
        { args: [[0, 3, 7, 2, 5, 8, 4, 6, 0, 1]], expected: 9, label: "With duplicates", hidden: false },
        { args: [[]], expected: 0, label: "Empty array", hidden: false },
        { args: [[-3, -2, -1, 10]], expected: 3, label: "Negative sequence", hidden: true },
      ],
      starterCode: `function longestConsecutive(nums) {\n  // Write your O(n) solution here\n  \n}\n`,
    },
  },
  {
    id: "dsa-two-pointers-sliding",
    order: 2,
    track: "dsa",
    title: "Two Pointers & Sliding Window",
    difficulty: "Medium",
    keyPatterns: ["Shrinking Window", "Opposite Ends", "Monotonic Invariants"],
    problems: [
      { id: "3sum", title: "3Sum", difficulty: "Medium", pattern: "Sorted Two Pointers" },
      { id: "container-water", title: "Container With Most Water", difficulty: "Medium", pattern: "Greedy Pointers" },
      { id: "longest-substring", title: "Longest Substring Without Repeating Characters", difficulty: "Medium", pattern: "Variable Sliding Window" },
      { id: "min-window-sub", title: "Minimum Window Substring", difficulty: "Hard", pattern: "Frequency Window" },
    ],
    gatekeeper: {
      title: "Longest Repeating Character Replacement",
      prompt:
        "Given a string s of uppercase letters and an integer k, you can replace at most k characters with any other uppercase letter. Return the length of the longest substring containing the same letter.",
      expectedComplexity: "Time O(n), Space O(26) using sliding window tracking maxFreq.",
      edgeCases: ["k >= s.length", "k = 0", "All identical characters"],
      functionName: "characterReplacement",
      testCases: [
        { args: ["ABAB", 2], expected: 4, label: "Full replacement", hidden: false },
        { args: ["AABABBA", 1], expected: 4, label: "Single replacement", hidden: false },
        { args: ["AAAA", 0], expected: 4, label: "Zero replacements", hidden: false },
        { args: ["ABCDE", 1], expected: 2, label: "All distinct chars", hidden: true },
      ],
      starterCode: `function characterReplacement(s, k) {\n  // Sliding window solution\n  \n}\n`,
    },
  },
  {
    id: "dsa-stacks-binary-search",
    order: 3,
    track: "dsa",
    title: "Monotonic Stacks & Binary Search",
    difficulty: "Medium",
    keyPatterns: ["Monotonic Stack", "Binary Search on Answer", "Rotated Array Search"],
    problems: [
      { id: "daily-temps", title: "Daily Temperatures", difficulty: "Medium", pattern: "Monotonic Decreasing Stack" },
      { id: "koko-bananas", title: "Koko Eating Bananas", difficulty: "Medium", pattern: "Binary Search on Answer" },
      { id: "search-rotated", title: "Search in Rotated Sorted Array", difficulty: "Medium", pattern: "Modified Binary Search" },
      { id: "largest-rect", title: "Largest Rectangle in Histogram", difficulty: "Hard", pattern: "Monotonic Stack" },
    ],
    gatekeeper: {
      title: "Capacity To Ship Packages Within D Days",
      prompt:
        "Given an array of package weights in order and an integer days, find the minimum ship weight capacity to ship all packages within days.",
      expectedComplexity: "Time O(n log(sum(weights))), Space O(1) using Binary Search on Answer [max(weights), sum(weights)].",
      edgeCases: ["days = 1", "days = weights.length", "Large single package"],
      functionName: "shipWithinDays",
      testCases: [
        { args: [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5], expected: 15, label: "10 packages in 5 days", hidden: false },
        { args: [[3, 2, 2, 4, 1, 4], 3], expected: 6, label: "6 packages in 3 days", hidden: false },
        { args: [[1, 2, 3, 1, 1], 4], expected: 3, label: "Tight daily cap", hidden: false },
        { args: [[10, 50, 100, 100, 50, 100, 100, 100], 5], expected: 160, label: "Heavy packages", hidden: true },
      ],
      starterCode: `function shipWithinDays(weights, days) {\n  // Binary search on capacity\n  \n}\n`,
    },
  },
  {
    id: "dsa-trees-bst",
    order: 4,
    track: "dsa",
    title: "Trees, BST & Traversals",
    difficulty: "Medium",
    keyPatterns: ["DFS Postorder", "BFS Level Order", "BST Bounds", "Lowest Common Ancestor"],
    problems: [
      { id: "level-order", title: "Binary Tree Level Order Traversal", difficulty: "Medium", pattern: "BFS Queue" },
      { id: "validate-bst", title: "Validate Binary Search Tree", difficulty: "Medium", pattern: "Min/Max Bounds DFS" },
      { id: "lca-bt", title: "Lowest Common Ancestor of a Binary Tree", difficulty: "Medium", pattern: "Postorder DFS" },
      { id: "max-path-sum", title: "Binary Tree Maximum Path Sum", difficulty: "Hard", pattern: "Tree DP" },
    ],
    gatekeeper: {
      title: "Validate Binary Search Tree & Kth Smallest",
      prompt:
        "Explain and implement a function to validate whether a binary tree is a valid BST. Then discuss how you would find the Kth smallest element in O(h + k) time.",
      expectedComplexity: "Time O(n), Space O(h) recursion stack with strict (min, max) bounds.",
      edgeCases: ["Duplicate values", "Integer min/max boundary values", "Skewed tree", "Deep subtree violating ancestor bound"],
      functionName: "isValidBST",
      testCases: [
        { args: [{ val: 2, left: { val: 1, left: null, right: null }, right: { val: 3, left: null, right: null } }], expected: true, label: "Valid 3-node BST", hidden: false },
        { args: [{ val: 5, left: { val: 1, left: null, right: null }, right: { val: 4, left: { val: 3, left: null, right: null }, right: { val: 6, left: null, right: null } } }], expected: false, label: "Invalid right child", hidden: false },
        { args: [{ val: 2, left: { val: 2, left: null, right: null }, right: null }], expected: false, label: "Duplicate values", hidden: false },
        { args: [null], expected: true, label: "Empty tree", hidden: true },
      ],
      starterCode: `function isValidBST(root) {\n  // Validate using (min, max) bounds\n  \n}\n`,
    },
  },
  {
    id: "dsa-graphs",
    order: 5,
    track: "dsa",
    title: "Graphs, Topological Sort & Shortest Paths",
    difficulty: "Medium → Hard",
    keyPatterns: ["BFS/DFS Grid", "Kahn's Topological Sort", "Union-Find (DSU)", "Dijkstra"],
    problems: [
      { id: "num-islands", title: "Number of Islands", difficulty: "Medium", pattern: "Grid DFS/BFS" },
      { id: "course-schedule", title: "Course Schedule II", difficulty: "Medium", pattern: "Topological Sort" },
      { id: "rotting-oranges", title: "Rotting Oranges", difficulty: "Medium", pattern: "Multi-Source BFS" },
      { id: "network-delay", title: "Network Delay Time", difficulty: "Medium", pattern: "Dijkstra Min-Heap" },
    ],
    gatekeeper: {
      title: "Course Schedule (Cycle Detection & Ordering)",
      prompt:
        "Given numCourses and a list of prerequisite pairs [a, b] (take b before a), return a valid course ordering or an empty array if a cycle makes completion impossible.",
      expectedComplexity: "Time O(V + E), Space O(V + E) via Kahn's BFS topological sort or 3-color DFS.",
      edgeCases: ["Disconnected graph", "Self-loop", "Empty prerequisites", "Cycle in a subgraph"],
      functionName: "findOrder",
      testCases: [
        { args: [2, [[1, 0]]], expected: [0, 1], label: "Simple dependency", hidden: false },
        { args: [2, [[1, 0], [0, 1]]], expected: [], label: "Direct cycle", hidden: false },
        { args: [1, []], expected: [0], label: "Single course", hidden: false },
        { args: [3, [[1, 0], [2, 1], [0, 2]]], expected: [], label: "3-node cycle", hidden: true },
      ],
      starterCode: `function findOrder(numCourses, prerequisites) {\n  // Build adjacency list + indegrees\n  \n}\n`,
    },
  },
  {
    id: "dsa-dp",
    order: 6,
    track: "dsa",
    title: "Dynamic Programming",
    difficulty: "Medium → Hard",
    keyPatterns: ["1D/2D Memoization", "Tabulation", "0/1 Knapsack", "State Compression"],
    problems: [
      { id: "house-robber", title: "House Robber", difficulty: "Medium", pattern: "1D DP" },
      { id: "coin-change", title: "Coin Change", difficulty: "Medium", pattern: "Unbounded Knapsack" },
      { id: "lis", title: "Longest Increasing Subsequence", difficulty: "Medium", pattern: "DP / Patience Sort" },
      { id: "edit-distance", title: "Edit Distance", difficulty: "Hard", pattern: "2D String DP" },
    ],
    gatekeeper: {
      title: "Coin Change (Minimum Coins)",
      prompt:
        "Given an array of coin denominations and a target amount, return the fewest number of coins needed to make up that amount, or -1 if impossible.",
      expectedComplexity: "Time O(amount * coins.length), Space O(amount) bottom-up DP.",
      edgeCases: ["amount = 0", "Unreachable amount", "Coin larger than amount", "Greedy fails (e.g. coins [1,3,4], amount 6)"],
      functionName: "coinChange",
      testCases: [
        { args: [[1, 2, 5], 11], expected: 3, label: "Standard [1,2,5], 11", hidden: false },
        { args: [[2], 3], expected: -1, label: "Unreachable amount", hidden: false },
        { args: [[1], 0], expected: 0, label: "Zero amount", hidden: false },
        { args: [[1, 3, 4], 6], expected: 2, label: "Greedy trap (3+3=6)", hidden: true },
      ],
      starterCode: `function coinChange(coins, amount) {\n  // Bottom-up DP\n  \n}\n`,
    },
  },
];

const SYSTEM_DESIGN_MODULES = [
  {
    id: "sd-url-shortener",
    order: 1,
    track: "system_design",
    title: "URL Shortener & Read-Heavy Caching",
    difficulty: "Foundational",
    keyPatterns: ["Base62 Encoding", "Cache-Aside (Redis)", "Read Replicas", "301 vs 302 Redirects"],
    problems: [
      { id: "sd-capacity", title: "Back-of-the-envelope QPS & Storage Estimation", difficulty: "Easy", pattern: "Estimation" },
      { id: "sd-keygen", title: "Collision-free Short Key Generation (Snowflake / Counter)", difficulty: "Medium", pattern: "ID Gen" },
      { id: "sd-caching", title: "Hot-Key Caching & Eviction Strategy (LRU)", difficulty: "Medium", pattern: "Caching" },
    ],
    gatekeeper: {
      title: "Design TinyURL (100M DAU, 100:1 Read/Write Ratio)",
      prompt:
        "Design a scalable URL shortener handling 100M daily active users with a 100:1 read-to-write ratio, sub-20ms redirect latency, and custom alias support.",
      expectedComplexity: "Cover API design, Base62 / distributed ID gen, Redis cache-aside, Postgres/NoSQL partitioning, and 301 vs 302 analytics trade-offs.",
      edgeCases: ["Hot celebrity URL traffic spike", "Hash collisions", "Expired links cleanup"],
    },
  },
  {
    id: "sd-rate-limiter",
    order: 2,
    track: "system_design",
    title: "Distributed Rate Limiter & API Gateway",
    difficulty: "Medium",
    keyPatterns: ["Token Bucket", "Sliding Window Log/Counter", "Redis Lua Atomic Scripts", "Fail-Open vs Fail-Closed"],
    problems: [
      { id: "sd-algo", title: "Token Bucket vs Leaky Bucket vs Sliding Window", difficulty: "Medium", pattern: "Algorithms" },
      { id: "sd-race", title: "Eliminating Race Conditions with Redis Lua Scripts", difficulty: "Medium", pattern: "Concurrency" },
      { id: "sd-headers", title: "HTTP 429 & X-RateLimit-* Headers", difficulty: "Easy", pattern: "API Design" },
    ],
    gatekeeper: {
      title: "Design a Distributed API Rate Limiter",
      prompt:
        "Design a distributed rate limiter sitting at the API Gateway layer for a multi-tenant AI platform handling 50k RPS across multiple regions.",
      expectedComplexity: "Cover algorithm choice, atomic Redis Lua counters, distributed sync trade-offs, and Redis outage fallback.",
      edgeCases: ["Boundary burst problem", "Clock skew across nodes", "Redis cluster failover"],
    },
  },
  {
    id: "sd-news-feed",
    order: 3,
    track: "system_design",
    title: "News Feed & Hybrid Fan-Out",
    difficulty: "Medium → Hard",
    keyPatterns: ["Fan-out on Write vs Read", "Hybrid Celebrity Routing", "Cursor Pagination", "Async Message Queues"],
    problems: [
      { id: "sd-fanout", title: "Fan-out on Write vs Fan-out on Read Trade-offs", difficulty: "Medium", pattern: "Fan-out" },
      { id: "sd-cursor", title: "Cursor vs Offset Pagination at Scale", difficulty: "Easy", pattern: "Pagination" },
      { id: "sd-cdn", title: "Media Storage (S3 + CDN) & Ranking Pipeline", difficulty: "Medium", pattern: "Media" },
    ],
    gatekeeper: {
      title: "Design a Social Media Home Feed",
      prompt:
        "Design a real-time home feed supporting users with 100 followers AND celebrities with 50M followers, keeping feed loads under 200ms.",
      expectedComplexity: "Hybrid fan-out (push for normal users via Kafka/Queue, pull-merge for celebrities), Redis sorted sets, cursor pagination, CDN for media.",
      edgeCases: ["Celebrity thundering herd", "Inactive user wasted fan-out", "Duplicate posts during pagination"],
    },
  },
  {
    id: "sd-distributed-chat",
    order: 4,
    track: "system_design",
    title: "Real-Time Chat & Presence System",
    difficulty: "Hard",
    keyPatterns: ["WebSockets Stateful Gateways", "Pub/Sub Routing", "Message Ordering (Snowflake IDs)", "Offline Push Delivery"],
    problems: [
      { id: "sd-ws", title: "Managing Millions of Persistent WebSocket Connections", difficulty: "Hard", pattern: "WebSockets" },
      { id: "sd-store", title: "Cassandra / Sharded Storage for Chat History", difficulty: "Medium", pattern: "Sharding" },
      { id: "sd-presence", title: "Heartbeat-based Online/Offline Presence", difficulty: "Medium", pattern: "Presence" },
    ],
    gatekeeper: {
      title: "Design WhatsApp / Slack Real-Time Messaging",
      prompt:
        "Design a low-latency 1:1 and group chat system supporting 50M concurrent users, delivery receipts (sent/delivered/read), and offline sync.",
      expectedComplexity: "Stateful WebSocket gateway + Redis/Kafka Pub/Sub router, Snowflake ordering IDs, partitioned message store, push notification workers.",
      edgeCases: ["Out-of-order delivery across devices", "Group chat fan-out", "Reconnection storm"],
    },
  },
];

const COMPANY_RUBRICS = {
  general: {
    id: "general",
    name: "Product-Based General",
    focus: "Balanced DSA optimality, clean modular code, clear communication, and pragmatic system design.",
    barCriteria: [
      "Clarifies requirements and constraints before coding/designing",
      "Discusses brute-force vs optimal trade-offs",
      "Writes clean, bug-free logic and checks edge cases",
      "Accurately derives time and space complexity",
    ],
  },
  amazon: {
    id: "amazon",
    name: "Amazon",
    focus: "Strong Leadership Principles (Customer Obsession, Ownership, Dive Deep, Bias for Action) + clean, maintainable code and operational excellence.",
    barCriteria: [
      "Probes deeply into edge cases, failure modes, and operational reliability (Dive Deep)",
      "Expects structured STAR-format behavioral examples with measurable impact",
      "Prefers clean, readable, production-minded code over overly clever tricks",
      "Evaluates trade-offs around latency, cost, and scale",
    ],
  },
  google: {
    id: "google",
    name: "Google",
    focus: "Optimal asymptotic complexity, General Cognitive Ability (GCA), ambiguity handling, and clean algorithmic rigor.",
    barCriteria: [
      "Strictly expects optimal Time & Space complexity and proofs of correctness",
      "Tests follow-up scale constraints (e.g., 'What if data doesn't fit in RAM?')",
      "Evaluates structured decomposition of ambiguous problems",
      "Penalizes jumping into code without dry-running edge cases",
    ],
  },
  flipkart: {
    id: "flipkart",
    name: "Flipkart",
    focus: "Pragmatic problem solving, machine-coding cleanliness, concurrency, and high-traffic e-commerce scale (flash sales).",
    barCriteria: [
      "Values modular, extensible code structure and clean abstractions",
      "Tests concurrency, caching, and consistency under flash-sale traffic spikes",
      "Expects practical database schema and indexing choices",
      "Strong emphasis on end-to-end working logic",
    ],
  },
  startup: {
    id: "startup",
    name: "High-Growth AI / Product Startup",
    focus: "End-to-end ownership, pragmatic full-stack & AI engineering trade-offs, shipping velocity, and debugging real-world bottlenecks.",
    barCriteria: [
      "Focuses on practical engineering trade-offs over textbook memorization",
      "Values observability, cost awareness, fallback design, and security",
      "Evaluates clear communication and product intuition",
      "Tests ability to iterate quickly from MVP to scale",
    ],
  },
};

function getAllModules() {
  return [...DSA_MODULES, ...SYSTEM_DESIGN_MODULES];
}

function getModuleById(moduleId) {
  return getAllModules().find((m) => m.id === moduleId) || null;
}

function getNextModule(moduleId) {
  const current = getModuleById(moduleId);
  if (!current) return null;
  const trackList = current.track === "dsa" ? DSA_MODULES : SYSTEM_DESIGN_MODULES;
  return trackList.find((m) => m.order === current.order + 1) || null;
}

module.exports = {
  DSA_MODULES,
  SYSTEM_DESIGN_MODULES,
  COMPANY_RUBRICS,
  getAllModules,
  getModuleById,
  getNextModule,
};
