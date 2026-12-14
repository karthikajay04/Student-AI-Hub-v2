// src/data/blind75Meta.js
// Enriches each Blind 75 problem with LeetCode URL, problem statement, examples, starter code, and checkpoint badges.

const CHECKPOINT_BADGES = {
  "dsa-arrays-hashing": { id: "badge-arrays", name: "Array Architect", icon: "🏅", desc: "Mastered Arrays & Hashing" },
  "dsa-two-pointers-sliding": { id: "badge-window", name: "Window Tactician", icon: "⚡", desc: "Mastered Two Pointers & Sliding Window" },
  "dsa-stacks-binary-search": { id: "badge-bsearch", name: "Binary Striker", icon: "🎯", desc: "Mastered Stacks & Binary Search" },
  "dsa-trees-bst": { id: "badge-trees", name: "Tree Navigator", icon: "🌳", desc: "Mastered Trees & BST" },
  "dsa-graphs": { id: "badge-graphs", name: "Graph Explorer", icon: "🕸️", desc: "Mastered Graphs & Shortest Paths" },
  "dsa-dp": { id: "badge-dp", name: "DP Grandmaster", icon: "🧠", desc: "Mastered Dynamic Programming" },
};

const PROBLEM_DETAILS = {
  "two-sum": {
    leetcodeUrl: "https://leetcode.com/problems/two-sum/",
    description: "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target. You may assume each input has exactly one solution and you may not use the same element twice.",
    examples: [
      { input: "nums = [2,7,11,15], target = 9", output: "[0,1]" },
      { input: "nums = [3,2,4], target = 6", output: "[1,2]" },
    ],
    functionName: "twoSum",
    testCases: [
      { args: [[2, 7, 11, 15], 9], expected: [0, 1], label: "Basic pair", hidden: false },
      { args: [[3, 2, 4], 6], expected: [1, 2], label: "Non-zero start", hidden: false },
      { args: [[3, 3], 6], expected: [0, 1], label: "Duplicate values", hidden: true },
    ],
  },
  "group-anagrams": {
    leetcodeUrl: "https://leetcode.com/problems/group-anagrams/",
    description: "Given an array of strings strs, group the anagrams together. You can return the answer in any order.",
    examples: [
      { input: 'strs = ["eat","tea","tan","ate","nat","bat"]', output: '[["bat"],["nat","tan"],["ate","eat","tea"]]' },
    ],
    functionName: "groupAnagrams",
    testCases: [],
  },
  "top-k-frequent": {
    leetcodeUrl: "https://leetcode.com/problems/top-k-frequent-elements/",
    description: "Given an integer array nums and an integer k, return the k most frequent elements in O(n) or O(n log k) time.",
    examples: [
      { input: "nums = [1,1,1,2,2,3], k = 2", output: "[1,2]" },
    ],
    functionName: "topKFrequent",
    testCases: [],
  },
  "subarray-sum-k": {
    leetcodeUrl: "https://leetcode.com/problems/subarray-sum-equals-k/",
    description: "Given an array of integers nums and an integer k, return the total number of contiguous subarrays whose sum equals to k.",
    examples: [
      { input: "nums = [1,1,1], k = 2", output: "2" },
      { input: "nums = [1,2,3], k = 3", output: "2" },
    ],
    functionName: "subarraySum",
    testCases: [
      { args: [[1, 1, 1], 2], expected: 2, label: "Overlapping subarrays", hidden: false },
      { args: [[1, 2, 3], 3], expected: 2, label: "Single + pair", hidden: false },
      { args: [[1, -1, 0], 0], expected: 3, label: "Negative & zero sum", hidden: true },
    ],
  },
  "3sum": {
    leetcodeUrl: "https://leetcode.com/problems/3sum/",
    description: "Given an integer array nums, return all unique triplets [nums[i], nums[j], nums[k]] such that i != j != k and nums[i] + nums[j] + nums[k] == 0.",
    examples: [{ input: "nums = [-1,0,1,2,-1,-4]", output: "[[-1,-1,2],[-1,0,1]]" }],
    functionName: "threeSum",
    testCases: [],
  },
  "container-water": {
    leetcodeUrl: "https://leetcode.com/problems/container-with-most-water/",
    description: "Given an integer array height of length n, find two lines that together with the x-axis form a container holding the most water.",
    examples: [{ input: "height = [1,8,6,2,5,4,8,3,7]", output: "49" }],
    functionName: "maxArea",
    testCases: [
      { args: [[1, 8, 6, 2, 5, 4, 8, 3, 7]], expected: 49, label: "Standard peaks", hidden: false },
      { args: [[1, 1]], expected: 1, label: "Minimal pair", hidden: false },
    ],
  },
  "longest-substring": {
    leetcodeUrl: "https://leetcode.com/problems/longest-substring-without-repeating-characters/",
    description: "Given a string s, find the length of the longest substring without repeating characters.",
    examples: [
      { input: 's = "abcabcbb"', output: "3" },
      { input: 's = "bbbbb"', output: "1" },
    ],
    functionName: "lengthOfLongestSubstring",
    testCases: [
      { args: ["abcabcbb"], expected: 3, label: "Repeating prefix", hidden: false },
      { args: ["bbbbb"], expected: 1, label: "All identical", hidden: false },
      { args: ["pwwkew"], expected: 3, label: "Middle window", hidden: true },
    ],
  },
  "min-window-sub": {
    leetcodeUrl: "https://leetcode.com/problems/minimum-window-substring/",
    description: "Given two strings s and t, return the minimum window substring of s such that every character in t (including duplicates) is included in the window.",
    examples: [{ input: 's = "ADOBECODEBANC", t = "ABC"', output: '"BANC"' }],
    functionName: "minWindow",
    testCases: [],
  },
  "daily-temps": {
    leetcodeUrl: "https://leetcode.com/problems/daily-temperatures/",
    description: "Given an array of daily temperatures, return an array answer such that answer[i] is the number of days you have to wait after the ith day to get a warmer temperature.",
    examples: [{ input: "temperatures = [73,74,75,71,69,72,76,73]", output: "[1,1,4,2,1,1,0,0]" }],
    functionName: "dailyTemperatures",
    testCases: [
      { args: [[73, 74, 75, 71, 69, 72, 76, 73]], expected: [1, 1, 4, 2, 1, 1, 0, 0], label: "Standard forecast", hidden: false },
      { args: [[30, 40, 50, 60]], expected: [1, 1, 1, 0], label: "Strictly increasing", hidden: false },
    ],
  },
  "koko-bananas": {
    leetcodeUrl: "https://leetcode.com/problems/koko-eating-bananas/",
    description: "Return the minimum integer eating speed k such that Koko can eat all banana piles within h hours.",
    examples: [{ input: "piles = [3,6,7,11], h = 8", output: "4" }],
    functionName: "minEatingSpeed",
    testCases: [
      { args: [[3, 6, 7, 11], 8], expected: 4, label: "Standard piles", hidden: false },
      { args: [[30, 11, 23, 4, 20], 5], expected: 30, label: "Exact hours = piles", hidden: false },
    ],
  },
  "search-rotated": {
    leetcodeUrl: "https://leetcode.com/problems/search-in-rotated-sorted-array/",
    description: "Given a rotated sorted array nums of distinct integers and target, return the index of target in O(log n) time, or -1 if not found.",
    examples: [{ input: "nums = [4,5,6,7,0,1,2], target = 0", output: "4" }],
    functionName: "search",
    testCases: [
      { args: [[4, 5, 6, 7, 0, 1, 2], 0], expected: 4, label: "Found in right half", hidden: false },
      { args: [[4, 5, 6, 7, 0, 1, 2], 3], expected: -1, label: "Not present", hidden: false },
    ],
  },
  "largest-rect": {
    leetcodeUrl: "https://leetcode.com/problems/largest-rectangle-in-histogram/",
    description: "Given an array of integers heights representing the histogram's bar height where the width of each bar is 1, return the area of the largest rectangle in the histogram.",
    examples: [{ input: "heights = [2,1,5,6,2,3]", output: "10" }],
    functionName: "largestRectangleArea",
    testCases: [],
  },
  "level-order": {
    leetcodeUrl: "https://leetcode.com/problems/binary-tree-level-order-traversal/",
    description: "Given the root of a binary tree, return the level order traversal of its nodes' values (from left to right, level by level).",
    examples: [{ input: "root = [3,9,20,null,null,15,7]", output: "[[3],[9,20],[15,7]]" }],
    functionName: "levelOrder",
    testCases: [],
  },
  "validate-bst": {
    leetcodeUrl: "https://leetcode.com/problems/validate-binary-search-tree/",
    description: "Given the root of a binary tree, determine if it is a valid binary search tree (BST).",
    examples: [{ input: "root = [2,1,3]", output: "true" }],
    functionName: "isValidBST",
    testCases: [],
  },
  "lca-bt": {
    leetcodeUrl: "https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-tree/",
    description: "Given a binary tree, find the lowest common ancestor (LCA) of two given nodes p and q in the tree.",
    examples: [{ input: "root = [3,5,1,6,2,0,8], p = 5, q = 1", output: "3" }],
    functionName: "lowestCommonAncestor",
    testCases: [],
  },
  "max-path-sum": {
    leetcodeUrl: "https://leetcode.com/problems/binary-tree-maximum-path-sum/",
    description: "Given the root of a binary tree, return the maximum path sum of any non-empty path.",
    examples: [{ input: "root = [-10,9,20,null,null,15,7]", output: "42" }],
    functionName: "maxPathSum",
    testCases: [],
  },
  "num-islands": {
    leetcodeUrl: "https://leetcode.com/problems/number-of-islands/",
    description: "Given an m x n 2D binary grid representing '1's (land) and '0's (water), return the number of islands.",
    examples: [{ input: 'grid = [["1","1","0"],["1","0","0"],["0","0","1"]]', output: "2" }],
    functionName: "numIslands",
    testCases: [],
  },
  "course-schedule": {
    leetcodeUrl: "https://leetcode.com/problems/course-schedule-ii/",
    description: "Return the ordering of courses you should take to finish all numCourses given prerequisite pairs [a, b], or [] if impossible.",
    examples: [{ input: "numCourses = 2, prerequisites = [[1,0]]", output: "[0,1]" }],
    functionName: "findOrder",
    testCases: [],
  },
  "rotting-oranges": {
    leetcodeUrl: "https://leetcode.com/problems/rotting-oranges/",
    description: "Return the minimum number of minutes until no cell has a fresh orange (1) adjacent to rotten oranges (2), or -1 if impossible.",
    examples: [{ input: "grid = [[2,1,1],[1,1,0],[0,1,1]]", output: "4" }],
    functionName: "orangesRotting",
    testCases: [],
  },
  "network-delay": {
    leetcodeUrl: "https://leetcode.com/problems/network-delay-time/",
    description: "Given directed weighted edges times[i] = (u, v, w), return the minimum time for all n nodes to receive a signal sent from node k.",
    examples: [{ input: "times = [[2,1,1],[2,3,1],[3,4,1]], n = 4, k = 2", output: "2" }],
    functionName: "networkDelayTime",
    testCases: [],
  },
  "house-robber": {
    leetcodeUrl: "https://leetcode.com/problems/house-robber/",
    description: "Given an integer array nums representing money at each house, return the maximum amount you can rob without robbing two adjacent houses.",
    examples: [{ input: "nums = [2,7,9,3,1]", output: "12" }],
    functionName: "rob",
    testCases: [
      { args: [[1, 2, 3, 1]], expected: 4, label: "4 houses", hidden: false },
      { args: [[2, 7, 9, 3, 1]], expected: 12, label: "5 houses", hidden: false },
    ],
  },
  "coin-change": {
    leetcodeUrl: "https://leetcode.com/problems/coin-change/",
    description: "Return the fewest number of coins needed to make up amount, or -1 if that amount cannot be made up.",
    examples: [{ input: "coins = [1,2,5], amount = 11", output: "3" }],
    functionName: "coinChange",
    testCases: [
      { args: [[1, 2, 5], 11], expected: 3, label: "Standard [1,2,5]", hidden: false },
      { args: [[2], 3], expected: -1, label: "Impossible", hidden: false },
    ],
  },
  lis: {
    leetcodeUrl: "https://leetcode.com/problems/longest-increasing-subsequence/",
    description: "Given an integer array nums, return the length of the longest strictly increasing subsequence.",
    examples: [{ input: "nums = [10,9,2,5,3,7,101,18]", output: "4" }],
    functionName: "lengthOfLIS",
    testCases: [
      { args: [[10, 9, 2, 5, 3, 7, 101, 18]], expected: 4, label: "Standard LIS", hidden: false },
      { args: [[7, 7, 7, 7]], expected: 1, label: "All equal", hidden: true },
    ],
  },
  "edit-distance": {
    leetcodeUrl: "https://leetcode.com/problems/edit-distance/",
    description: "Given two strings word1 and word2, return the minimum number of operations (insert, delete, replace) required to convert word1 to word2.",
    examples: [{ input: 'word1 = "horse", word2 = "ros"', output: "3" }],
    functionName: "minDistance",
    testCases: [],
  },
};

function buildStarterTemplates(fnName = "solve") {
  return {
    javascript: `function ${fnName}(...args) {\n  // Write your optimal JavaScript solution\n  \n}\n`,
    python: `class Solution:\n    def ${fnName}(self, *args):\n        # Write your optimal Python solution\n        pass\n`,
    java: `class Solution {\n    public Object ${fnName}() {\n        // Write your optimal Java solution\n        return null;\n    }\n}\n`,
    cpp: `class Solution {\npublic:\n    void ${fnName}() {\n        // Write your optimal C++ solution\n    }\n};\n`,
  };
}

function enrichProblem(problem) {
  const details = PROBLEM_DETAILS[problem.id] || {};
  const fnName = details.functionName || "solve";
  return {
    ...problem,
    leetcodeUrl:
      details.leetcodeUrl ||
      `https://leetcode.com/problemset/?search=${encodeURIComponent(problem.title)}`,
    description: details.description || `Solve "${problem.title}" using the ${problem.pattern} pattern with optimal complexity.`,
    examples: details.examples || [],
    functionName: fnName,
    testCases: details.testCases || [],
    starterTemplates: buildStarterTemplates(fnName),
  };
}

module.exports = { CHECKPOINT_BADGES, PROBLEM_DETAILS, enrichProblem };
