import React, { Suspense, lazy } from "react";
import "./App.css";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";

import { FloatingNavDemo } from "./components/FloatingNavDemo";
import ProtectedRoute from "./components/ProtectedRoute";
import CommandPalette from "./components/CommandPalette";
import QuickStartBanner from "./components/QuickStartBanner";
import { useAuth } from "@/store/auth";

// Route-level code splitting so each page & heavy library (Spline 3D, SyntaxHighlighter) loads on demand
const CoreHero = lazy(() => import("./components/ui/syntra-hero"));
const ChromaGrid = lazy(() => import("./components/ChromaGrid/ChromaGrid"));
const WobbleCardDemo = lazy(() =>
  import("./components/WobbleCardDemo").then((m) => ({ default: m.WobbleCardDemo }))
);
const ContactPage = lazy(() => import("./components/ContactPage"));
const Login = lazy(() =>
  import("./components/login/login").then((m) => ({ default: m.Login }))
);
const ProfilePage = lazy(() => import("./components/ProfilePage"));
const MultiToolWorkbench = lazy(() =>
  import("./components/Tools/shared/MultiToolWorkbench")
);
const TeamWorkspace = lazy(() => import("./components/Tools/Collab/TeamWorkspace"));

function RouteLoader() {
  return (
    <div className="min-h-screen bg-[#f8f7f3] flex items-center justify-center text-[#74716c] text-xs font-mono">
      Loading workspace...
    </div>
  );
}

function ProtectedShell({ children, showTopNav = false }) {
  return (
    <ProtectedRoute>
      <>
        {showTopNav && <FloatingNavDemo />}
        <CommandPalette />
        <Suspense fallback={<RouteLoader />}>{children}</Suspense>
      </>
    </ProtectedRoute>
  );
}

function App() {
  const isLogin = useAuth((s) => s.isLogin);

  const router = createBrowserRouter([
    // PUBLIC ROUTES
    {
      path: "/",
      element: (
        <Suspense fallback={<RouteLoader />}>
          <CoreHero />
        </Suspense>
      ),
    },
    {
      path: "/login",
      element: (
        <Suspense fallback={<RouteLoader />}>
          <Login />
        </Suspense>
      ),
    },
    {
      path: "/about",
      element: (
        <>
          {isLogin && <FloatingNavDemo />}
          <Suspense fallback={<RouteLoader />}>
            <WobbleCardDemo />
          </Suspense>
        </>
      ),
    },
    {
      path: "/contact",
      element: (
        <>
          {isLogin && <FloatingNavDemo />}
          <Suspense fallback={<RouteLoader />}>
            <ContactPage />
          </Suspense>
        </>
      ),
    },

    // PROTECTED ROUTES
    {
      path: "/tools",
      element: (
        <ProtectedShell showTopNav>
          <div
            className="min-h-screen pt-24 pb-16 px-4 sm:px-6 text-[#171717]"
            style={{
              fontFamily: "'Onest', 'IBM Plex Sans', sans-serif",
              background:
                "radial-gradient(ellipse 60% 50% at 80% 10%, rgba(255,122,47,0.06) 0%, transparent 70%), radial-gradient(ellipse 60% 50% at 20% 0%, rgba(255,255,255,0.9) 0%, transparent 70%), #f8f7f3",
            }}
          >
            <div className="max-w-5xl mx-auto mb-6">
              <p className="flex items-center gap-2.5 text-[11px] font-medium tracking-[0.2em] uppercase text-[#74716c]">
                <span className="size-2 rounded-full bg-[#ff7a2f] shadow-[0_0_0_4px_rgba(255,122,47,0.14)]" />
                Multi-tool AI workbench
              </p>
              <h1 className="mt-2.5 text-3xl sm:text-4xl font-normal tracking-[-0.03em] text-[#171717]">
                Choose a workspace <span className="text-[#ff7a2f]">module.</span>
              </h1>
            </div>

            <QuickStartBanner />

            <div className="max-w-5xl mx-auto mb-8 rounded-2xl border border-[#d9d6d0] bg-white/85 backdrop-blur-md p-6 flex flex-wrap items-center justify-between gap-4 shadow-[0_14px_34px_-22px_rgba(90,78,62,0.28)]">
              <div className="space-y-1.5">
                <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#ff7a2f] font-medium">
                  07 · Flagship module
                </span>
                <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#171717]">
                  Interview Prep Studio — Mastery-Gated DSA &amp; System Design
                </h2>
                <p className="text-sm text-[#74716c] max-w-2xl leading-relaxed">
                  Pass AI gatekeeper interviews to unlock Blind 75 and System Design checkpoints, run 50k RPS architecture stress tests, and track Start → Now readiness.
                </p>
              </div>
              <a
                href="/tools/interview-prep"
                className="h-10 px-5 inline-flex items-center rounded-full bg-[#ff7a2f] hover:bg-[#ea681e] text-white text-xs font-medium transition-colors duration-150 shrink-0"
              >
                Open Interview Studio →
              </a>
            </div>

            <ChromaGrid />
          </div>
        </ProtectedShell>
      ),
    },
    // PERSISTENT KEEP-ALIVE MULTI-TOOL WORKBENCH (switching tools never unmounts state)
    {
      element: (
        <ProtectedShell>
          <MultiToolWorkbench />
        </ProtectedShell>
      ),
      children: [
        { path: "/tools/interview-prep", element: null },
        { path: "/tools/collab", element: null },
        { path: "/tools/aichatbot", element: null },
        { path: "/tools/knowledge-hub", element: null },
        { path: "/tools/code-studio", element: null },
        { path: "/tools/resumeanalyzer", element: null },
        { path: "/tools/study-planner", element: null },
        { path: "/tools/telemetry", element: null },
      ],
    },
    {
      path: "/tools/collab/:projectId",
      element: (
        <ProtectedShell>
          <TeamWorkspace />
        </ProtectedShell>
      ),
    },
    {
      path: "/profile",
      element: (
        <ProtectedShell>
          <ProfilePage />
        </ProtectedShell>
      ),
    },

    // LEGACY ROUTE REDIRECTS (100% backward-compatible bookmarks)
    { path: "/tools/codegenerator", element: <Navigate to="/tools/code-studio" replace /> },
    { path: "/tools/codedebugger", element: <Navigate to="/tools/code-studio" replace /> },
    { path: "/tools/textsummarizer", element: <Navigate to="/tools/knowledge-hub" replace /> },
    { path: "/tools/videosummarizer", element: <Navigate to="/tools/knowledge-hub" replace /> },
    { path: "/tools/roadmapdeveloper", element: <Navigate to="/tools/study-planner" replace /> },
    { path: "/tools/todolist", element: <Navigate to="/tools/study-planner" replace /> },
    { path: "/tools/timer", element: <Navigate to="/tools/study-planner" replace /> },
  ]);

  return <RouterProvider router={router} />;
}

export default App;
