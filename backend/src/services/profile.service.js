// src/services/profile.service.js
const db = require("../db");
const { getStreakAndBadges } = require("./interview.service");

const memProfiles = new Map();

function defaultProfile(userId, name = "Student Developer") {
  return {
    user_id: userId,
    name,
    headline: "Software & AI Engineer (BE Final Year)",
    bio: "Building Applied-AI systems, mastering Blind 75 DSA & scalable System Design.",
    experience_level: "Intermediate",
    skills: ["React", "Node.js", "PostgreSQL", "Python", "System Design"],
    github_url: "",
    leetcode_username: "",
    college: "B.E. Computer Science & Engineering",
    graduation_year: "2026",
    past_projects: [
      {
        title: "Student AI Hub V2",
        role: "Lead Full-Stack & AI Engineer",
        summary: "Multi-LLM failover gateway, Hybrid pgvector RAG, and Mastery-Gated Interview Studio.",
        url: "",
      },
    ],
  };
}

async function getRawProfile(userId, fallbackName = "Student Developer") {
  try {
    const res = await db.query(
      `SELECT u.name, p.*
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.id = $1`,
      [userId]
    );
    if (res.rows.length > 0 && res.rows[0].user_id) {
      const row = res.rows[0];
      return {
        ...defaultProfile(userId, row.name || fallbackName),
        ...row,
        skills: Array.isArray(row.skills) ? row.skills : [],
        past_projects: Array.isArray(row.past_projects) ? row.past_projects : [],
      };
    }
    const name = res.rows[0]?.name || fallbackName;
    return memProfiles.get(userId) || defaultProfile(userId, name);
  } catch (err) {
    return memProfiles.get(userId) || defaultProfile(userId, fallbackName);
  }
}

async function upsertProfile(userId, userName, payload = {}) {
  const current = await getRawProfile(userId, userName);
  const skills = Array.isArray(payload.skills)
    ? payload.skills.map((s) => String(s).trim()).filter(Boolean).slice(0, 20)
    : typeof payload.skills === "string"
    ? payload.skills.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20)
    : current.skills;

  const pastProjects = Array.isArray(payload.past_projects)
    ? payload.past_projects
        .filter((p) => p && p.title)
        .slice(0, 8)
        .map((p) => ({
          title: String(p.title).slice(0, 120),
          role: String(p.role || "Developer").slice(0, 80),
          summary: String(p.summary || "").slice(0, 280),
          url: String(p.url || "").slice(0, 255),
        }))
    : current.past_projects;

  const next = {
    user_id: userId,
    name: userName || current.name,
    headline: String(payload.headline ?? current.headline).slice(0, 160),
    bio: String(payload.bio ?? current.bio).slice(0, 600),
    experience_level: ["Beginner", "Intermediate", "Advanced"].includes(payload.experience_level)
      ? payload.experience_level
      : current.experience_level,
    skills,
    github_url: String(payload.github_url ?? current.github_url).slice(0, 255),
    leetcode_username: String(payload.leetcode_username ?? current.leetcode_username).slice(0, 120),
    college: String(payload.college ?? current.college).slice(0, 160),
    graduation_year: String(payload.graduation_year ?? current.graduation_year).slice(0, 16),
    past_projects: pastProjects,
    updated_at: new Date().toISOString(),
  };

  memProfiles.set(userId, next);

  try {
    await db.query(
      `INSERT INTO user_profiles
         (user_id, headline, bio, experience_level, skills, github_url, leetcode_username, college, graduation_year, past_projects, updated_at)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10::jsonb,NOW())
       ON CONFLICT (user_id)
       DO UPDATE SET
         headline = EXCLUDED.headline,
         bio = EXCLUDED.bio,
         experience_level = EXCLUDED.experience_level,
         skills = EXCLUDED.skills,
         github_url = EXCLUDED.github_url,
         leetcode_username = EXCLUDED.leetcode_username,
         college = EXCLUDED.college,
         graduation_year = EXCLUDED.graduation_year,
         past_projects = EXCLUDED.past_projects,
         updated_at = NOW()`,
      [
        userId,
        next.headline,
        next.bio,
        next.experience_level,
        JSON.stringify(next.skills),
        next.github_url,
        next.leetcode_username,
        next.college,
        next.graduation_year,
        JSON.stringify(next.past_projects),
      ]
    );
  } catch (err) {
    // In-memory profile already updated
  }

  return next;
}

/**
 * Returns a rich public Developer Profile Card (profile + Blind 75 streak/badges)
 * safe to show to project owners reviewing join requests.
 */
async function getPublicDeveloperCard(userId, fallbackName = "Developer") {
  const [profile, streak] = await Promise.all([
    getRawProfile(userId, fallbackName),
    getStreakAndBadges(userId).catch(() => ({
      currentStreak: 0,
      totalSolved: 0,
      badges: [],
    })),
  ]);

  return {
    userId,
    name: profile.name || fallbackName,
    headline: profile.headline,
    bio: profile.bio,
    experienceLevel: profile.experience_level,
    skills: profile.skills || [],
    githubUrl: profile.github_url || "",
    leetcodeUsername: profile.leetcode_username || "",
    college: profile.college || "",
    graduationYear: profile.graduation_year || "",
    pastProjects: profile.past_projects || [],
    codingStats: {
      currentStreak: streak.currentStreak || 0,
      totalSolved: streak.totalSolved || 0,
      earnedBadges: (streak.badges || []).filter((b) => b.earned),
    },
  };
}

module.exports = { getRawProfile, upsertProfile, getPublicDeveloperCard };
