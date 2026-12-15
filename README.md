# Student AI Hub V2

A full-stack **Applied-AI Engineering, Interview Preparation, and Real-Time Collaboration Platform** built with a **Resilient Multi-LLM Gateway**, **Hybrid RAG (`pgvector` + PostgreSQL Full-Text Search + RRF)**, a **ReAct Tool-Calling Agent**, a **Permission-Gated Local Repo Coding Agent**, an **AES-256-GCM Encrypted BYOK Vault**, a **Socket.IO Real-Time TeamSpace**, and a **Keep-Alive Multi-Tool Split Workbench**.

> Originally developed as a BE Final-Year Major Project and re-engineered end-to-end into a production-grade Applied-AI platform showcasing modern LLM systems architecture, security hardening, and full-stack software engineering.

---

## Table of Contents

- [System Architecture](#system-architecture)
- [Core Platform Capabilities](#core-platform-capabilities)
- [The 8 Integrated Modules](#the-8-integrated-modules)
- [Multi-Tool Workbench & UI Design](#multi-tool-workbench--ui-design)
- [Security, Privacy & Reliability](#security-privacy--reliability)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [Automated AI Evals & Testing](#automated-ai-evals--testing)

---

## System Architecture

```mermaid
flowchart LR
    UI["React 19 + Vite Frontend\n(Warm Paper UI · Keep-Alive Multi-Tool Workbench · Split View)"]
    UI -->|JWT + REST + SSE| API["Express 4 API Server\n(Helmet · CORS · Per-User Rate Limiters)"]
    UI <-->|JWT-Auth WebSockets| WS["Socket.IO Realtime Server\n(Presence · Typing · Chat · Kanban)"]

    API --> GW["Resilient Multi-LLM Gateway\n(Auto-Failover · Circuit Breaker · User-Scoped LRU Cache)"]
    API --> AGENT["ReAct Tool-Calling Agent\n(6-Turn Memory · Abortable SSE)"]
    API --> CODEAGENT["Code Studio V3 Agent\n(Read/Edit/Search Step Protocol)"]
    API --> RAG["Hybrid RAG Pipeline\n(Chunking · 768-d Embeddings · RRF)"]
    API --> SO["Schema-Validated JSON Extractor\n(Auto-Repair Retries)"]
    API --> VAULT["BYOK Key Vault\n(AES-256-GCM Encrypted Per-User Keys)"]

    GW --> P1["Google Gemini 2.0"]
    GW --> P2["OpenRouter: Meta Muse Ember 1.1"]
    GW --> P3["OpenRouter: NVIDIA Nemotron 3.5"]
    GW --> P4["OpenRouter: Google Gemma 4 26B"]
    GW --> P5["Local Ollama"]

    RAG --> PG["PostgreSQL 16 + pgvector + tsvector\n(Automatic In-Memory Fallback Offline)"]
    AGENT --> RAG
    AGENT --> PG
    VAULT --> PG
    WS --> PG
    GW --> TEL["User-Scoped AI Telemetry\n(TTFT · p95 · Cache & Failover Rates)"]
    TEL --> PG
```

---

## Core Platform Capabilities

- **Resilient Multi-LLM Gateway (`aiGateway.service.js`)**
  - Automatic provider failover across **Google Gemini 2.0, OpenRouter Free Suite (`meta/muse-ember-1.1:free`, `nvidia/nemotron-3.5-super-vl:free`, `google/gemma-4-26b-a4b-it:free`), and Local Ollama**—plus **Perplexity Decider V1.3 (`perplexity/pplx-decider-v1.3:free`)** via OpenRouter's structured Decisions API (`POST /api/openrouter/decide`).
  - Per-provider **Circuit Breaker** (trips for 60s after 3 consecutive server/network failures; BYOK `401/403` user-key auth errors are isolated so one bad user key never poisons shared provider health).
  - **User-Scoped LRU Cache** keyed by `userId + modelOverride + prompt` to prevent cross-tenant cache leaks while eliminating redundant token spend.
  - **Real-Time SSE Token Streaming** with client `AbortController` cancellation and backend `req.on("close")` stream teardown.
- **Bring Your Own Key (BYOK) Encrypted Vault (`userKeys.service.js`, `crypto.js`)**
  - Users can configure and manage their own **Gemini, OpenRouter (unlocking Muse Ember, Nemotron 3.5, Gemma 4, and Decider V1.3), or Local Ollama** keys directly from the Profile drawer.
  - Keys are encrypted at rest with **AES-256-GCM** (random IV + authenticated tag) derived via scrypt, decrypted only in-memory at request time, and never returned in plaintext to the frontend.
- **Zero-Config Offline Fallback**
  - Every stateful backend service (Auth, Keys, Hybrid RAG, Roadmaps, Notes, Interview Prep, TeamSpace, Telemetry) gracefully falls back to an in-memory store when PostgreSQL is unavailable, allowing instant local evaluation out of the box.

---

## The 8 Integrated Modules

### 1. AI Agent (`AIChatbot`)
- Real-time **SSE streaming** ReAct agent (`POST /api/agent/chat`) with 6-turn sliding-window conversation memory and abortable generation.
- Equipped with 5 user-scoped tools (`search_knowledge_base`, `create_roadmap_item`, `list_roadmap_items`, `add_note`, `list_notes`) with defensive tool execution guards and expandable RAG citations.
- Persists the last 30 messages locally in `localStorage` for instant reload recovery.

### 2. Knowledge Hub (`Hybrid RAG`)
- Upload **PDFs/text files**, paste raw notes, or ingest **YouTube transcripts** to automatically chunk, embed (768-dim), and index into PostgreSQL **`pgvector` + `tsvector` Full-Text Search**.
- Re-ranks vector + lexical candidates using **Reciprocal Rank Fusion (RRF)** and returns grounded answers with `[1]`, `[2]` citations.
- Includes one-click **Summaries, Interactive Flashcards (with Flip All), and Scored Quizzes**, with full local workspace persistence.

### 3. Code Studio V3 (Local Repo AI Agent)
- Browser-native local workspace integration using the **File System Access API** (`showDirectoryPicker`) with `<input webkitdirectory>` fallback.
- **Permission-Gated Agent Loop (`POST /api/code-agent/step`)**: Reads files, searches repositories, and proposes edits step-by-step—every action requires user approval.
- **`.aiignore` & Privacy Controls (`aiPermissions.js`)**: Block sensitive files/folders (e.g., `.env`, `secrets/`, custom globs) and configure per-tool read/write permissions before the AI can see them.
- **Pure-JS LCS Diff Review (`lineDiff.js`)**: Inspect proposed changes in **Unified or Split diff** views before merging edits directly to disk.
- Also includes standalone **Code Generator** and **AI Debugger** modes.

### 4. Resume Studio & Interactive Editor
- Upload a PDF/TXT resume for **ATS scoring, section-by-section diagnostics, and optional Job Description (JD) gap analysis** powered by schema-validated JSON output.
- **Full Live Resume Editor**: Apply AI suggestions inline across Summary, Skills, multi-entry Experience, and Projects sections, auto-save drafts locally, re-score the live draft in one click, and export clean printable PDF reports.

### 5. Study Planner
- **AI Roadmap Generator**: Generates structured, milestone-based learning roadmaps with expandable subtasks and debounced note syncing.
- **Task & Notes Workspace**: Manage daily study tasks with one-click AI task breakdown.
- **Focus Timer (Pomodoro)**: Configurable presets, Web Audio completion chimes, and session tracking that stay ticking in the background via the keep-alive workbench.

### 6. Interview Prep Studio
- **Mastery Sheets (Blind 75 & Curated Tracks)**: Join sheets, filter by difficulty/status/search, and track streaks and checkpoint badges.
- **LeetCode-Style Problem Solver & Isolated Code Sandbox (`codeSandbox.js`)**: Multi-language editor, per-problem `localStorage` code drafts, direct LeetCode problem links, isolated test-case execution with Expected vs. Actual diffs, and AI code verification.
- **Simulated AI Interviews**: Practice conversational **DSA, System Design (with Scale Simulator), and Company-Specific** interview rounds with hints, rubrics, and progress analytics.

### 7. TeamSpace (Real-Time Collaboration Hub)
- **Project Discovery & Team Formation**: Post project/hackathon ideas, inspect applicant developer profiles (skills, GitHub, past projects), and accept/manage team members with RBAC roles.
- **Real-Time Channels (Socket.IO)**: Discord-style multi-channel chat (`backend/src/realtime/socketServer.js`) with JWT-authenticated rooms (`project:<id>`), live online presence, typing indicators, and rate-limited `@ai` in-channel assistant mentions.
- **Collaborative Kanban Board & Notion-Style Docs**: Real-time task status updates across connected teammates, plus shared project docs with unsaved-change tracking and delete controls.

### 8. AI Gateway & Telemetry Dashboard
- Live user-scoped observability (`GET /api/telemetry`) displaying **TTFT (Time to First Token), p95 latency, total requests, cache hit rate, failover rate, and per-provider circuit-breaker health** (accurately reflecting BYOK key readiness).
- Includes a 10-second live auto-refresh toggle and status filters (`All` / `Success` / `Errors`).

---

## Multi-Tool Workbench & UI Design

- **Warm Paper Design System**: Cohesive editorial light interface (`#f8f7f3` warm paper canvas, `#ffffff` crisp hairline cards, `#d9d6d0` borders, `#171717` ink, `#74716c` muted grey, `#ff7a2f` orange accents, `Onest` + `IBM Plex Mono` typography with `tabular-nums`, and dark code surfaces for high-contrast code editing).
- **Interactive 5-Layer Isometric Hero (`src/components/ui/syntra-hero.tsx`)**: Hover/tap-exploded 3D isometric architecture core with orbital crystal particles, cursor-tracking floor grid spotlight, and cube-flip CTA buttons mapping all 5 platform layers.
- **GSAP Cursor-Spotlight Tool Directory (`ChromaGrid.jsx`)**: Custom soft-3D tool thumbnails illuminated from monochrome to full color under a GSAP radial cursor spotlight.
- **Keep-Alive Multi-Tool Switching (`MultiToolWorkbench.jsx`)**: Switching between any of the 8 tools on the `56px` left icon rail keeps visited tools mounted in memory—streams, timers, open folders, and diffs never reset.
- **Side-by-Side Split View**: Click **Split** in the `48px` top header or **`Shift + Click`** any icon on the left rail to run two tools simultaneously (e.g., *Interview Prep* alongside *AI Agent*, or *Code Studio* alongside *Knowledge Hub*).
- **Unified Profile Drawer & 3D Login**: Slide-over account drawer consolidating Profile & Streaks, BYOK API Keys, About, Contact, and Logout, paired with an interactive Spline 3D login screen matched to the warm paper canvas.

---

## Security, Privacy & Reliability

| Layer | Implementation |
| --- | --- |
| **Authentication** | JWT Bearer Auth + Google OAuth 2.0 + `bcrypt` password hashing |
| **API Key Storage (BYOK)** | Per-user **AES-256-GCM** encryption at rest; zero plaintext leakage |
| **Access Control (IDOR)** | Strict `user_id` ownership checks on all DB queries, RAG chunks, telemetry, and TeamSpace RBAC rooms |
| **Client Code Sandbox** | Network APIs (`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `importScripts`, `indexedDB`) shadowed + identifier validation |
| **Prompt & Payload Guards** | Server-controlled system prompts (no client system-prompt injection), 16,000-char prompt caps, payload size limits, per-user rate limiters |
| **Upload & HTTP Hardening** | `helmet`, allowlisted `ALLOWED_ORIGINS` CORS, 10MB upload cap, MIME validation, guaranteed `finally` temp-file `safeUnlink` |
| **AI Resilience** | Multi-provider circuit breaker, automatic failover, schema-validated JSON auto-retry, SSE disconnect cleanup |

---

## Tech Stack

- **Frontend:** React 19, Vite 7, Tailwind CSS v4, React Router v7, Zustand, Socket.IO Client, Lucide Icons, React Markdown, React Syntax Highlighter, Motion / GSAP
- **Backend:** Node.js, Express 4, Socket.IO 4, PostgreSQL 16 (`pg` + `pgvector`), Multer, `pdf-parse`, `youtube-transcript`, `helmet`, `express-rate-limit`, `jsonwebtoken`, `bcrypt`, `googleapis`
- **AI Providers:** Google Generative AI (`@google/generative-ai`), OpenRouter Chat Completions + Decisions API (`meta/muse-ember-1.1:free`, `nvidia/nemotron-3.5-super-vl:free`, `google/gemma-4-26b-a4b-it:free`, `perplexity/pplx-decider-v1.3:free`), Ollama (`ollama`)
- **Infrastructure:** Docker Compose (`pgvector/pgvector:pg16`)

---

## Project Structure

```text
Student-AI-Hub-v2/
├── docker-compose.yml              # PostgreSQL 16 + pgvector with auto-schema init
├── backend/
│   ├── db/schema.sql               # Full relational + pgvector + tsvector schema
│   ├── evals/runEvals.js           # Automated AI gateway, JSON & RAG eval suite
│   └── src/
│       ├── index.js                # Express + HTTP + Socket.IO server entry
│       ├── db.js                   # PostgreSQL pool + offline resilience
│       ├── realtime/
│       │   └── socketServer.js     # JWT Socket.IO rooms, presence, typing, chat, kanban
│       ├── middleware/             # auth.js, rateLimit.js, upload.js
│       ├── prompts/                # Server-controlled systemPrompts.js
│       ├── data/                   # blind75Meta.js, interviewCurriculum.js
│       ├── utils/                  # crypto.js (AES-256-GCM), structuredOutput.js, mailer.js
│       ├── controllers/            # 13 domain controllers
│       ├── routes/                 # Modular REST API routers
│       └── services/               # aiGateway, agent, codeAgent, rag, interview, collab,
│                                   # resume, telemetry, userKeys, scaleSimulator, providers
└── frontend/
    └── src/
        ├── App.jsx                 # Keep-alive workbench route architecture
        ├── api/                    # Axios client with JWT interceptors
        ├── store/                  # Zustand auth & app state
        ├── utils/                  # workspaceFs.js, aiPermissions.js, lineDiff.js,
        │                           # codeSandbox.js, exportReport.js
        └── components/
            ├── Navbar/             # Minimal top bar + right-side Profile drawer
            ├── Profile/            # Profile, Streaks, Badges & BYOK Key Manager
            └── Tools/
                ├── shared/         # MultiToolWorkbench, WorkbenchContext, ToolLayout, HistoryDrawer
                ├── AIChatbot.jsx
                ├── KnowledgeHub.jsx
                ├── CodeStudio.jsx  # + FileTreeSidebar, DiffReviewPanel, PermissionsModal
                ├── ResumeAnalyzer.jsx
                ├── StudyPlanner.jsx
                ├── TelemetryDashboard.jsx
                ├── InterviewPrep/  # MasterySheetsView, ProblemSolverModal, MockInterview, ScaleSim
                └── CollabHub/      # Project discovery + TeamWorkspace (Socket.IO)
```

---

## API Reference

All protected endpoints require `Authorization: Bearer <token>`.

| Prefix | Highlights |
| --- | --- |
| `/api/auth` | Email/password signup & login, Google OAuth 2.0 callback, session verification |
| `/api/keys` | Save, list (masked), test, and delete AES-256-GCM encrypted BYOK provider keys |
| `/api/generate`, `/api/generate/stream` | Unified LLM generation & SSE streaming via the Multi-LLM Gateway |
| `/api/agent/chat` | ReAct tool-calling agent with SSE streaming and RAG/Roadmap/Notes tools |
| `/api/code-agent/step` | Permission-gated local repository coding agent step execution |
| `/api/codegen`, `/api/debug` | Standalone code generation and debugging |
| `/api/openrouter/decide` | Structured `noul` / `choice` / `score` evaluations via Perplexity Decider V1.3 |
| `/api/rag` | Document ingestion, Hybrid RAG query (`pgvector` + FTS + RRF), flashcards, quiz |
| `/api/analyze-resume`, `/api/summarize-text`, `/api/summarize-video` | Resume/JD ATS analysis, PDF/text summarization, YouTube transcript summarization |
| `/api/roadmap`, `/api/notes`, `/api/history` | AI study roadmaps, subtasks, notes, and per-tool execution history |
| `/api/interview` | Blind 75 mastery sheets, code verification, streaks/badges, mock & system design interviews |
| `/api/collab` | TeamSpace projects, join requests, channels, messages, Kanban tasks, shared docs |
| `/api/profile`, `/api/telemetry`, `/api/contact` | User profile & streaks, user-scoped AI gateway telemetry, contact form |

---

## Quick Start

### Prerequisites
- **Node.js 18+** and **npm**
- **Docker** (optional — if skipped, the backend automatically runs in zero-config in-memory mode)
- At least one AI provider API key (e.g., **Gemini, OpenRouter, or local Ollama** — configurable in `.env` or via the in-app **BYOK Key Manager**)

### 1. Clone the Repository
```bash
git clone https://github.com/karthikajay04/Student-AI-Hub-v2.git
cd Student-AI-Hub-v2
```

### 2. Start PostgreSQL with `pgvector` (Optional)
```bash
docker compose up -d
```
*(Automatically initializes `backend/db/schema.sql` with `pgvector`, `knowledge_chunks`, `ai_telemetry`, and all relational tables.)*

### 3. Start the Backend
```bash
cd backend
cp .env.example .env
# Edit .env to set JWT_SECRET and at least one AI provider key
npm install
npm start
```
The API & Socket.IO server runs at `http://localhost:5001`.

### 4. Start the Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Server port (default: `5001`) |
| `NODE_ENV` | No | `development` or `production` |
| `DATABASE_URL` | No* | PostgreSQL connection URI (*falls back to in-memory store if offline) |
| `JWT_SECRET` | Yes | Strong secret used for JWT signing and BYOK key derivation |
| `ALLOWED_ORIGINS` | No | Comma-separated CORS allowlist (default includes `http://localhost:5173`) |
| `GEMINI_API_KEY` | Optional | Google Gemini API key (or configure per-user via BYOK) |
| `OPENROUTER_API_KEY` | Optional | OpenRouter API key (unlocks Muse Ember, Nemotron 3.5, Gemma 4 & Decider V1.3) |
| `OPENROUTER_MODEL` | Optional | Default OpenRouter model override (default: `meta/muse-ember-1.1:free`) |
| `OLLAMA_HOST` | Optional | Local Ollama endpoint (default: `http://localhost:11434`) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth 2.0 credentials |
| `GOOGLE_REDIRECT_URI` / `GOOGLE_AUTH_REDIRECT` | Optional | OAuth backend callback & frontend redirect URLs |
| `RESEND_API_KEY` / `MAIL_USER` | Optional | Contact form email delivery via Resend |

### Frontend (`frontend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | Yes | Backend API base URL (default: `http://localhost:5001`) |

---

## Automated AI Evals & Testing

Run the backend automated eval suite (verifies gateway failover, structured JSON validation, RAG ranking, and safety guards):
```bash
cd backend
npm run eval
```

Run a production build check on the frontend:
```bash
cd frontend
npm run build
```

---

## License

Built by [Karthik Ajay](https://github.com/karthikajay04) and contributors for the BE Final-Year Major Project, re-architected for V2.
