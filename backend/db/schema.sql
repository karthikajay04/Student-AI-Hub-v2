-- Student AI Hub V2 Database Schema
-- Requires PostgreSQL 15+ with pgvector extension

CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================
-- 1. USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 2. NOTES / TO-DO
-- ============================================================
CREATE TABLE IF NOT EXISTS notes (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notes_user_id ON notes(user_id);

-- ============================================================
-- 3. STUDY ROADMAPS & SUBTASKS
-- ============================================================
CREATE TABLE IF NOT EXISTS roadmap_items (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  notes TEXT DEFAULT '',
  expanded BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_roadmap_items_user_id ON roadmap_items(user_id);

CREATE TABLE IF NOT EXISTS roadmap_subtasks (
  id SERIAL PRIMARY KEY,
  item_id INTEGER NOT NULL REFERENCES roadmap_items(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  done BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_roadmap_subtasks_item_id ON roadmap_subtasks(item_id);

-- ============================================================
-- 4. HYBRID RAG KNOWLEDGE BASE (pgvector + Full-Text Search)
-- ============================================================
CREATE TABLE IF NOT EXISTS knowledge_documents (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_type VARCHAR(32) NOT NULL, -- 'pdf' | 'text' | 'youtube' | 'note'
  title VARCHAR(255) NOT NULL,
  source_ref TEXT DEFAULT '',       -- filename or YouTube URL
  summary TEXT DEFAULT '',
  chunk_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_docs_user_id ON knowledge_documents(user_id);

CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id SERIAL PRIMARY KEY,
  document_id INTEGER NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  embedding vector(768),
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_user_id ON knowledge_chunks(user_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_doc_id ON knowledge_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_tsv ON knowledge_chunks USING GIN(tsv);

-- ============================================================
-- 5. AI GATEWAY TELEMETRY & OBSERVABILITY
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_telemetry (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  endpoint VARCHAR(64) NOT NULL,
  requested_provider VARCHAR(32) NOT NULL,
  actual_provider VARCHAR(32) NOT NULL,
  fallback_used BOOLEAN DEFAULT FALSE,
  cache_hit BOOLEAN DEFAULT FALSE,
  status VARCHAR(16) NOT NULL,      -- 'success' | 'error'
  latency_ms INTEGER NOT NULL,
  ttft_ms INTEGER,
  prompt_chars INTEGER DEFAULT 0,
  response_chars INTEGER DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_telemetry_created_at ON ai_telemetry(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_telemetry_user_id ON ai_telemetry(user_id);

-- ============================================================
-- 6. AI TOOL HISTORY (CHAT, AGENT, RAG, CODE, RESUME, SUMMARIES)
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tool_type VARCHAR(32) NOT NULL,
  title VARCHAR(255) NOT NULL,
  input_payload JSONB DEFAULT '{}'::jsonb,
  output_payload JSONB DEFAULT '{}'::jsonb,
  provider VARCHAR(32) DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_history_user_tool ON ai_history(user_id, tool_type, created_at DESC);

-- ============================================================
-- 7. USER BYOK API KEYS (AES-256-GCM ENCRYPTED AT REST)
-- ============================================================
CREATE TABLE IF NOT EXISTS user_api_keys (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider VARCHAR(32) NOT NULL,
  encrypted_key TEXT NOT NULL,
  key_hint VARCHAR(32) DEFAULT '',
  model_override VARCHAR(128) DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, provider)
);

CREATE INDEX IF NOT EXISTS idx_user_api_keys_user_id ON user_api_keys(user_id);

-- ============================================================
-- 8. INTERVIEW PREP STUDIO (MASTERY GATES, SESSIONS & ANALYTICS)
-- ============================================================
CREATE TABLE IF NOT EXISTS interview_module_progress (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  track VARCHAR(32) NOT NULL,          -- 'dsa' | 'system_design'
  module_id VARCHAR(64) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'locked', -- 'locked' | 'unlocked' | 'passed'
  best_score INTEGER DEFAULT 0,
  attempts INTEGER DEFAULT 0,
  solved_problems JSONB DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, module_id)
);

CREATE INDEX IF NOT EXISTS idx_interview_progress_user ON interview_module_progress(user_id);

CREATE TABLE IF NOT EXISTS interview_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode VARCHAR(32) NOT NULL,           -- 'dsa' | 'system_design' | 'behavioral'
  module_id VARCHAR(64) DEFAULT '',
  company VARCHAR(64) DEFAULT 'general',
  role VARCHAR(64) DEFAULT 'SDE-1',
  current_phase VARCHAR(32) NOT NULL DEFAULT 'CLARIFICATION',
  hints_used INTEGER DEFAULT 0,
  messages JSONB DEFAULT '[]'::jsonb,
  code_snapshot TEXT DEFAULT '',
  diagram_json JSONB DEFAULT '{"nodes":[],"edges":[]}'::jsonb,
  scorecard JSONB,
  elapsed_seconds INTEGER DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'active', -- 'active' | 'passed' | 'revise'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_interview_sessions_user ON interview_sessions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS interview_readiness_snapshots (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id INTEGER REFERENCES interview_sessions(id) ON DELETE SET NULL,
  mode VARCHAR(32) NOT NULL,
  module_id VARCHAR(64) DEFAULT '',
  company VARCHAR(64) DEFAULT 'general',
  overall_score INTEGER NOT NULL,
  hints_used INTEGER DEFAULT 0,
  elapsed_seconds INTEGER DEFAULT 0,
  verdict VARCHAR(16) NOT NULL,        -- 'PASS' | 'REVISE'
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_interview_snapshots_user ON interview_readiness_snapshots(user_id, created_at ASC);

-- ============================================================
-- 9. BLIND 75 SHEET ENROLLMENTS, CODE SUBMISSIONS & STREAK LOG
-- ============================================================
CREATE TABLE IF NOT EXISTS user_sheet_enrollments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sheet_id VARCHAR(64) NOT NULL,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, sheet_id)
);

CREATE TABLE IF NOT EXISTS user_dsa_submissions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  module_id VARCHAR(64) NOT NULL,
  problem_id VARCHAR(64) NOT NULL,
  language VARCHAR(24) NOT NULL,
  code TEXT NOT NULL,
  verdict VARCHAR(24) NOT NULL,        -- 'ACCEPTED' | 'NEEDS_FIX'
  time_complexity VARCHAR(64) DEFAULT '',
  space_complexity VARCHAR(64) DEFAULT '',
  feedback TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dsa_submissions_user ON user_dsa_submissions(user_id, problem_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_activity_log (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_date DATE NOT NULL DEFAULT CURRENT_DATE,
  solved_count INTEGER NOT NULL DEFAULT 1,
  UNIQUE(user_id, activity_date)
);

CREATE INDEX IF NOT EXISTS idx_activity_log_user ON user_activity_log(user_id, activity_date DESC);

-- ============================================================
-- 10. PUBLIC DEVELOPER PROFILES & TEAMSPACE COLLABORATION HUB
-- ============================================================
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  headline VARCHAR(160) DEFAULT 'Software & AI Engineer',
  bio TEXT DEFAULT '',
  experience_level VARCHAR(32) DEFAULT 'Intermediate', -- 'Beginner' | 'Intermediate' | 'Advanced'
  skills JSONB DEFAULT '[]'::jsonb,
  github_url VARCHAR(255) DEFAULT '',
  leetcode_username VARCHAR(120) DEFAULT '',
  college VARCHAR(160) DEFAULT '',
  graduation_year VARCHAR(16) DEFAULT '2026',
  past_projects JSONB DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS collab_projects (
  id SERIAL PRIMARY KEY,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  owner_name VARCHAR(150) NOT NULL DEFAULT '',
  title VARCHAR(180) NOT NULL,
  pitch TEXT NOT NULL,
  category VARCHAR(40) NOT NULL DEFAULT 'Hackathon', -- 'Hackathon' | 'Project' | 'Open Source' | 'Startup MVP'
  needed_roles JSONB DEFAULT '[]'::jsonb,
  tech_stack JSONB DEFAULT '[]'::jsonb,
  max_members INTEGER DEFAULT 5,
  repo_url VARCHAR(255) DEFAULT '',
  status VARCHAR(24) DEFAULT 'recruiting', -- 'recruiting' | 'in_progress' | 'shipped'
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_collab_projects_created ON collab_projects(created_at DESC);

CREATE TABLE IF NOT EXISTS collab_members (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES collab_projects(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name VARCHAR(150) NOT NULL DEFAULT '',
  role VARCHAR(40) NOT NULL DEFAULT 'Member', -- 'Owner' | 'Tech Lead' | 'Frontend' | 'Backend' | 'AI/ML' | 'Designer' | 'Member'
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(project_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_collab_members_project ON collab_members(project_id);
CREATE INDEX IF NOT EXISTS idx_collab_members_user ON collab_members(user_id);

CREATE TABLE IF NOT EXISTS collab_join_requests (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES collab_projects(id) ON DELETE CASCADE,
  applicant_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  applicant_name VARCHAR(150) NOT NULL DEFAULT '',
  requested_role VARCHAR(40) NOT NULL DEFAULT 'Member',
  message TEXT DEFAULT '',
  status VARCHAR(24) NOT NULL DEFAULT 'pending', -- 'pending' | 'accepted' | 'rejected'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(project_id, applicant_id)
);

CREATE TABLE IF NOT EXISTS collab_channels (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES collab_projects(id) ON DELETE CASCADE,
  name VARCHAR(64) NOT NULL,
  description VARCHAR(255) DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(project_id, name)
);

CREATE TABLE IF NOT EXISTS collab_messages (
  id SERIAL PRIMARY KEY,
  channel_id INTEGER NOT NULL REFERENCES collab_channels(id) ON DELETE CASCADE,
  sender_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  sender_name VARCHAR(150) NOT NULL DEFAULT 'Member',
  content TEXT NOT NULL,
  is_ai BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_collab_messages_channel ON collab_messages(channel_id, created_at ASC);

CREATE TABLE IF NOT EXISTS collab_tasks (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES collab_projects(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT DEFAULT '',
  status VARCHAR(24) NOT NULL DEFAULT 'todo', -- 'todo' | 'in_progress' | 'review' | 'done'
  priority VARCHAR(16) NOT NULL DEFAULT 'medium', -- 'low' | 'medium' | 'high'
  assignee_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  assignee_name VARCHAR(150) DEFAULT 'Unassigned',
  due_date VARCHAR(32) DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_collab_tasks_project ON collab_tasks(project_id);

CREATE TABLE IF NOT EXISTS collab_docs (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES collab_projects(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  icon VARCHAR(16) DEFAULT '📄',
  content TEXT DEFAULT '',
  updated_by VARCHAR(150) DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_collab_docs_project ON collab_docs(project_id);
