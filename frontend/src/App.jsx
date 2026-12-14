import React, { Suspense, lazy } from "react";
import "./App.css";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";

import { FloatingNavDemo } from "./components/FloatingNavDemo";
import ProtectedRoute from "./components/ProtectedRoute";
import CommandPalette from "./components/CommandPalette";
import QuickStartBanner from "./components/QuickStartBanner";
import { useAuth } from "@/store/auth";

// Route-level code splitting so each page & heavy library (Spline 3D, SyntaxHighlighter) loads on demand
const BackgroundLinesDemo = lazy(() =>
  import("./components/BackgroundLinesDemo").then((m) => ({ default: m.BackgroundLinesDemo }))
);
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
    <div className="min-h-screen bg-[#141415] flex items-center justify-center text-[#85858b] text-xs font-mono">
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
        <>
          {isLogin && <FloatingNavDemo />}
          <Suspense fallback={<RouteLoader />}>
            <BackgroundLinesDemo />
          </Suspense>
        </>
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
          <div className="min-h-screen bg-[#0c0c0d] pt-28 pb-12 px-4">
            <QuickStartBanner />
            <div className="max-w-5xl mx-auto mb-8 rounded-xl border border-white/[0.1] bg-[#19191b] p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[11px] font-mono text-[#85858b]">
                  07 · Flagship module
                </span>
                <h2 className="text-xl font-medium tracking-tight text-[#ededed]">
                  Interview Prep Studio — Mastery-Gated DSA &amp; System Design
                </h2>
                <p className="text-xs text-[#85858b] max-w-2xl leading-relaxed">
                  Pass AI gatekeeper interviews to unlock Blind 75 and System Design checkpoints, run 50k RPS architecture stress tests, and track Start → Now readiness.
                </p>
              </div>
              <a
                href="/tools/interview-prep"
                className="h-9 px-4 inline-flex items-center rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium transition-colors duration-150 shrink-0"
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
