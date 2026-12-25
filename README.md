# Student AI Hub V2

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Render-ff7a2f?style=for-the-badge)](https://student-ai-hub-frontend.onrender.com/)
[![React 19](https://img.shields.io/badge/React-19-171717?style=for-the-badge&logo=react)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Express%204%20%2B%20Socket.IO-171717?style=for-the-badge&logo=node.js)](https://nodejs.org/)
[![Render Blueprint](https://img.shields.io/badge/Deploy-Render%20Blueprint-46E3B7?style=for-the-badge&logo=render)](./render.yaml)

A full-stack **Applied-AI Engineering, Interview Preparation, and Real-Time Collaboration Platform** built with a **Resilient Multi-LLM Gateway**, **Hybrid RAG (`pgvector` + PostgreSQL Full-Text Search + RRF)**, a **ReAct Tool-Calling Agent**, a **Permission-Gated Local Repo Coding Agent**, an **AES-256-GCM Encrypted BYOK Vault**, a **Socket.IO Real-Time TeamSpace**, and a **Unified Top-Navbar Multi-Tool Split Workbench**.

> **Live App:** https://student-ai-hub-frontend.onrender.com/ *(supports **1-Click Interactive Demo**, Email/Password, and Google OAuth — free-tier backend may take ~30s on first cold wake-up)*

---

## Product Walkthrough

![Student AI Hub V2 Walkthrough](docs/screenshots/demo-walkthrough.gif)

---

## Table of Contents

- [Screenshots Gallery](#screenshots-gallery)
- [System Architecture](#system-architecture)
- [Core Platform Capabilities](#core-platform-capabilities)
- [The 8 Integrated Modules](#the-8-integrated-modules)
- [Unified Top-Navbar Workbench & Warm Paper UI](#unified-top-navbar-workbench--warm-paper-ui)
- [Security, Privacy & Reliability](#security-privacy--reliability)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Quick Start (Local)](#quick-start-local)
- [One-Click Cloud Deployment (Render Blueprint)](#one-click-cloud-deployment-render-blueprint)
- [Environment Variables](#environment-variables)
- [Automated AI Evals & Testing](#automated-ai-evals--testing)

---

## Screenshots Gallery

### Landing Page (5-Layer Isometric Core) & 3D Login

| Landing Page (`/`) — 5-Layer Isometric Architecture | 3D Spline Login (`/login`) — Google OAuth & 1-Click Demo |
| :---: | :---: |
| ![Landing Page Architecture](docs/screenshots/00b-landing-architecture.png) | ![3D Login Page](docs/screenshots/00c-login-3d.png) |

### Workbench Directory & AI Agent

| Multi-Tool AI Workbench (`/tools`) | AI Agent (Streaming ReAct + Dark Code Blocks) |
| :---: | :---: |
| ![Tools Directory](docs/screenshots/01-tools-directory.png) | ![AI Agent](docs/screenshots/02-ai-agent.png) |

### Interview Prep Studio (Blind 75 + Sandbox + 50k RPS System Design)

| Blind 75 Mastery Sheets | Isolated Code Sandbox (`Two Sum`) |
| :---: | :---: |
| ![Interview Sheets](docs/screenshots/03-interview-sheets.png) | ![Code Sandbox](docs/screenshots/04-interview-solver.png) |

| System Design Interview & 50k RPS Simulator | Developer Profile, 12-Week Heatmap & Badges |
| :---: | :---: |
| ![System Design Room](docs/screenshots/05-interview-room.png) | ![Developer Profile](docs/screenshots/15-profile-streak.png) |

### TeamSpace (Real-Time Collaboration Hub)

| Project & Hackathon Discovery Feed | Real-Time Channels & `@ai` Copilot |
| :---: | :---: |
| ![TeamSpace Feed](docs/screenshots/06-teamspace-feed.png) | ![TeamSpace Channels](docs/screenshots/07-teamspace-channels.png) |

| Live Kanban Board & AI Sprint Planner | Shared Markdown Blueprints |
| :---: | :---: |
| ![TeamSpace Kanban](docs/screenshots/08-teamspace-kanban.png) | ![TeamSpace Docs](docs/screenshots/09-teamspace-docs.png) |

### Code Studio, Resume Studio, Study Planner, Knowledge Hub & BYOK Vault

| Code Studio (Local Repo AI Agent) | Resume & JD ATS Studio |
| :---: | :---: |
| ![Code Studio](docs/screenshots/10-code-studio.png) | ![Resume Studio](docs/screenshots/11-resume-studio.png) |

| Study Planner (AI Roadmaps & Subtasks) | Knowledge Hub (Hybrid `pgvector` RAG) |
| :---: | :---: |
| ![Study Planner](docs/screenshots/12-study-planner.png) | ![Knowledge Hub](docs/screenshots/13-knowledge-hub.png) |

| AES-256-GCM Encrypted BYOK API Keys Vault |
| :---: |
| ![BYOK API Keys](docs/screenshots/14-profile-byok.png) |

---

## System Architecture

```mermaid
flowchart LR
    UI["React 19 + Vite Frontend\n(Warm Paper UI · Unified Top-Navbar Workbench · Split View)"]
    UI -->|JWT + REST + SSE| API["Express 4 API Server\n(Helmet · CORS · Per-User Rate Limiters)"]
    UI <-->|JWT-Auth WebSockets| WS["Socket.IO Realtime Server\n(Presence · Typing · Chat · Kanban)"]

    API --> GW["Resilient Multi-LLM Gateway\n(Auto-Failover · Circuit Breaker · User-Scoped LRU Cache)"]
    API --> AGENT["ReAct Tool-Calling Agent\n(6-Turn Memory · Abortable SSE)"]
    API --> CODEAGENT["Code Studio V3 Agent\n(Read/Edit/Search Step Protocol)"]
    API --> RAG["Hybrid RAG Pipeline\n(Chunking · 768-d Embeddings · RRF)"]
    API --> SO["Schema-Validated JSON Extractor\n(Auto-Repair Retries)"]
    API --> VAULT["BYOK Key Vault\n(AES-256-GCM Encrypted Per-User Keys)"]

    GW --> P1["OpenRouter: NVIDIA Nemotron 3.5 Lightning (Default)"]
    GW --> P2["OpenRouter: Auto Free Router (openrouter/free)"]
    GW --> P3["Google Gemini 2.0"]
    GW --> P4["OpenRouter: Google Gemma 4 31B"]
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
  - Defaults to **NVIDIA Nemotron 3.5 Lightning (`nvidia/nemotron-3.5-lightning:free`)** with automatic failover across **`openrouter/free`** (OpenRouter's live free model auto-router), **Google Gemini 2.0**, **Google Gemma 4 31B (`google/gemma-4-31b-it:free`)**, and **Local Ollama**—plus **Perplexity Decider V1.3 (`perplexity/pplx-decider-v1.3:free`)** via OpenRouter's structured Decisions API (`POST /api/openrouter/decide`).
  - Per-provider **Circuit Breaker** (trips for 60s after 3 consecutive server/network failures; BYOK `401/403` user-key auth errors are isolated so one bad user key never poisons shared provider health).
  - **User-Scoped LRU Cache** keyed by `userId + modelOverride + prompt` to prevent cross-tenant cache leaks while eliminating redundant token spend.
  - **Real-Time SSE Token Streaming** with client `AbortController` cancellation and backend `req.on("close")` stream teardown.
- **Bring Your Own Key (BYOK) Encrypted Vault (`userKeys.service.js`, `crypto.js`)**
  - Users can configure and test their own **Gemini, OpenRouter, or Local Ollama** keys directly from **Profile → API keys**.
  - Keys are encrypted at rest with **AES-256-GCM** (random IV + authenticated tag) derived via scrypt, decrypted only in-memory at request time, and never returned in plaintext to the frontend.
- **Zero-Config Offline / Cloud Fallback**
  - Every stateful backend service (Auth, Keys, Hybrid RAG, Roadmaps, Notes, Interview Prep, TeamSpace, Telemetry) gracefully falls back to an in-memory store when PostgreSQL is unavailable, allowing instant evaluation locally or on Render Free Tier without provisioning a database first.

---

## The 8 Integrated Modules

### 1. AI Agent (`AIChatbot`)
- Real-time **SSE streaming** ReAct agent (`POST /api/agent/chat`) with 6-turn sliding-window conversation memory and abortable generation.
- Equipped with 5 user-scoped tools (`search_knowledge_base`, `create_roadmap_item`, `list_roadmap_items`, `add_note`, `list_notes`), dark syntax-highlighted code blocks, and expandable RAG citations.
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

### 4. Resume Studio & Interactive Editor
- Upload a PDF/TXT resume for **ATS scoring, section-by-section diagnostics, and optional Job Description (JD) gap analysis** powered by schema-validated JSON output.
- **Full Live Resume Editor**: Apply AI suggestions inline across Summary, Skills, multi-entry Experience, and Projects sections, auto-save drafts locally, re-score in one click, and export printable PDF reports.

### 5. Study Planner
- **AI Roadmap Generator**: Generates structured, milestone-based learning roadmaps with expandable subtasks and debounced note syncing.
- **Task & Notes Workspace**: Manage daily study tasks with one-click AI task breakdown.
- **Focus Timer (Pomodoro)**: Configurable presets, Web Audio completion chimes, and session tracking that stay ticking in the background via the keep-alive workbench.

### 6. Interview Prep Studio
- **Mastery Sheets (Blind 75 & Curated Tracks)**: Join sheets, filter by difficulty/status/search, and track streaks and checkpoint badges.
- **LeetCode-Style Problem Solver & Isolated Code Sandbox (`codeSandbox.js`)**: Multi-language editor (JS, Python, Java, C++), per-problem `localStorage` code drafts, direct LeetCode links, isolated test-case execution, and AI code verification.
- **Simulated AI Interviews & 50k RPS Scale Simulator**: Practice conversational **DSA, System Design, and Company-Specific** interview rounds with hints, rubrics, and progress analytics.

### 7. TeamSpace (Real-Time Collaboration Hub)
- **Project Discovery & Team Formation**: Post project/hackathon ideas, inspect applicant developer profiles (skills, GitHub, Blind 75 streak), and manage team members with RBAC roles.
- **Real-Time Channels (Socket.IO)**: Discord-style multi-channel chat (`backend/src/realtime/socketServer.js`) with JWT-authenticated rooms (`project:<id>`), live online presence, typing indicators, and rate-limited `@ai` in-channel assistant mentions.
- **Collaborative Kanban Board & Shared Docs**: Real-time task status updates across connected teammates, AI sprint auto-planning, and shared Markdown blueprints with `.md` export.

### 8. AI Gateway & Telemetry Dashboard
- Live user-scoped observability (`GET /api/telemetry`) displaying **TTFT (Time to First Token), p95 latency, total requests, cache hit rate, failover rate, and per-provider circuit-breaker health**.
- Includes a 10-second live auto-refresh toggle and status filters (`All` / `Success` / `Errors`).

---

## Unified Top-Navbar Workbench & Warm Paper UI

- **Zero Disconnected Sidebar (`WorkbenchTopNav.jsx` + `MultiToolWorkbench.jsx`)**: Every tool, TeamSpace project workspace, and Profile view shares the exact same Warm Paper top navbar (`56px`) with a **`← Back`** button, contextual **`Tools / <Active Module> ▾`** 2-column tool switcher popover, **`⌘K` Quick Jump**, **Split View** toggle, and unified **Account Drawer**.
- **Fused Sub-Header Strip (`ToolLayout.jsx`)**: Tool-specific tabs, model selector, and History drawer sit in a clean `44px` bar directly beneath the top navbar—giving 100% horizontal breathing room to the workspace.
- **Warm Paper Design System (`index.css`)**: Cohesive editorial light interface (`#f8f7f3` warm paper canvas, `#ffffff` crisp cards, `#d9d6d0` hairline borders, `#171717` ink, `#74716c` muted grey, `#ff7a2f` orange accents, `Onest` + `IBM Plex Mono` typography) with intentional `#171717` dark surfaces reserved for code editors and syntax-highlighted code blocks.
- **Keep-Alive Multi-Tool Switching & Split View**: Switching tools never unmounts running streams, Pomodoro timers, or open repos. Open any two tools side-by-side from the **Split** button or `Shift + Click` inside the tool switcher.
- **Interactive 5-Layer Isometric Hero & GSAP Tool Directory**: Hover/tap-exploded 3D isometric architecture core (`syntra-hero.tsx`), GSAP cursor-spotlight 3D tool cards (`ChromaGrid.jsx`), and Spline 3D login (`login.tsx`) with **1-Click Interactive Demo** and **Google OAuth**.

---

## Security, Privacy & Reliability

| Layer | Implementation |
| --- | --- |
| **Authentication** | JWT Bearer Auth + Google OAuth 2.0 + 1-Click Guest Sandbox + `bcrypt` password hashing |
| **API Key Storage (BYOK)** | Per-user **AES-256-GCM** encryption at rest; zero plaintext leakage |
| **Access Control (IDOR)** | Strict `user_id` ownership checks on all DB queries, RAG chunks, telemetry, and TeamSpace RBAC rooms |
| **Client Code Sandbox** | Network APIs (`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `importScripts`, `indexedDB`) shadowed + identifier validation |
| **Prompt & Payload Guards** | Server-controlled system prompts, 16,000-char prompt caps, payload size limits, per-user rate limiters |
| **Upload & HTTP Hardening** | `helmet`, allowlisted `ALLOWED_ORIGINS` + `FRONTEND_HOST` CORS, 10MB upload cap, MIME validation, guaranteed `finally` temp-file `safeUnlink` |
| **AI Resilience** | Multi-provider circuit breaker, automatic failover (`Nemotron → openrouter/free → Gemini → Gemma 4 → Ollama`), schema-validated JSON auto-retry, SSE disconnect cleanup |

---

## Tech Stack

- **Frontend:** React 19, Vite 7, Tailwind CSS v4, React Router v7, Zustand, Socket.IO Client, Lucide Icons, React Markdown, React Syntax Highlighter, Motion / GSAP, Spline 3D
- **Backend:** Node.js, Express 4, Socket.IO 4, PostgreSQL 16 (`pg` + `pgvector`), Multer, `pdf-parse`, `youtube-transcript`, `helmet`, `express-rate-limit`, `jsonwebtoken`, `bcrypt`, `googleapis`
- **AI Providers:** OpenRouter (`nvidia/nemotron-3.5-lightning:free`, `openrouter/free`, `google/gemma-4-31b-it:free`, `perplexity/pplx-decider-v1.3:free`), Google Generative AI (`@google/generative-ai`), Ollama (`ollama`)
- **Infrastructure:** Render Blueprint (`render.yaml`) + Docker Compose (`pgvector/pgvector:pg16`)

---

## Project Structure

```text
Student-AI-Hub-v2/
├── render.yaml                     # One-click Render Blueprint (Backend Web Service + Static Frontend)
├── docker-compose.yml              # PostgreSQL 16 + pgvector with auto-schema init
├── docs/screenshots/               # Curated UI screenshots + demo-walkthrough.gif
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
│                                   # resume, telemetry, userKeys, scaleSimulator, openrouter, gemini, ollama
└── frontend/
    └── src/
        ├── App.jsx                 # Keep-alive workbench route architecture
        ├── api.js                  # Axios client with JWT interceptors & auto-HTTPS normalization
        ├── store/                  # Zustand auth & app state
        ├── utils/                  # workspaceFs.js, aiPermissions.js, lineDiff.js,
        │                           # codeSandbox.js, exportReport.js
        └── components/
            ├── AccountSidebar.jsx  # Unified right-side Account & API Keys drawer
            ├── ProtectedRoute.tsx  # Auth guard redirecting unauthenticated visits to /login
            ├── ui/syntra-hero.tsx  # 5-layer isometric hero & top navbar
            ├── ChromaGrid/         # GSAP cursor-spotlight 3D tool directory
            └── Tools/
                ├── shared/         # WorkbenchTopNav, MultiToolWorkbench, WorkbenchContext, ToolLayout, HistoryDrawer
                ├── AIChatbot.jsx
                ├── KnowledgeHub.jsx
                ├── CodeStudio.jsx  # + FileTreeSidebar, DiffReviewPanel, PermissionsModal
                ├── ResumeAnalyzer.jsx
                ├── StudyPlanner.jsx
                ├── TelemetryDashboard.jsx
                ├── InterviewPrep/  # MasterySheetsView, ProblemSolverModal, InterviewRoom, ReadinessAnalytics
                └── Collab/         # CollabHub (idea feed) + TeamWorkspace (Socket.IO channels, Kanban, docs)
```

---

## API Reference

All protected endpoints require `Authorization: Bearer <token>`.

| Prefix | Highlights |
| --- | --- |
| `/api/auth` | Email/password signup & login, 1-Click Demo (`POST /api/auth/demo`), Google OAuth 2.0, session verify |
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

## Quick Start (Local)

### Prerequisites
- **Node.js 18+** and **npm**
- **Docker** *(optional — if skipped, the backend automatically runs in zero-config in-memory mode)*
- At least one AI provider API key (e.g., **OpenRouter, Gemini, or local Ollama** — configurable in `.env` or via the in-app **BYOK Key Manager**)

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
# Edit .env to set JWT_SECRET and OPENROUTER_API_KEY (or GEMINI_API_KEY)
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

## One-Click Cloud Deployment (Render Blueprint)

This repository includes a ready-to-deploy [`render.yaml`](./render.yaml) Blueprint that provisions both the **Express + Socket.IO backend** (with persistent WebSockets & SSE) and the **Vite React SPA frontend** (with React Router `/* -> /index.html` rewrites):

1. Open [Render Blueprints](https://dashboard.render.com/blueprints) → **New Blueprint Instance**.
2. Select `karthikajay04/Student-AI-Hub-v2` (`main` branch).
3. Add your **`OPENROUTER_API_KEY`** (and optionally `DATABASE_URL` + Google OAuth credentials).
4. Click **Apply** — Render builds and connects both services automatically.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Server port (default: `5001`) |
| `NODE_ENV` | No | `development` or `production` |
| `DATABASE_URL` | No* | PostgreSQL connection URI (*falls back to in-memory store if offline) |
| `JWT_SECRET` | Yes | Strong secret used for JWT signing and BYOK key derivation |
| `ALLOWED_ORIGINS` / `FRONTEND_HOST` | No | CORS allowlist (default includes `http://localhost:5173`) |
| `OPENROUTER_API_KEY` | Recommended | OpenRouter API key (powers Nemotron 3.5 Lightning, `openrouter/free`, Gemma 4 & Decider V1.3) |
| `OPENROUTER_MODEL` | Optional | Default OpenRouter fallback model (default: `openrouter/free`) |
| `OPENROUTER_NEMOTRON_MODEL` | Optional | Primary Nemotron model (default: `nvidia/nemotron-3.5-lightning:free`) |
| `GEMINI_API_KEY` | Optional | Google Gemini API key (or configure per-user via BYOK) |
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
