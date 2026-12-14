import { useRef, useEffect } from "react";
import { gsap } from "gsap";
import { useNavigate } from "react-router-dom";
import aiAgentImg from "../../assets/tools/ai-agent.jpg";
import knowledgeHubImg from "../../assets/tools/knowledge-hub.jpg";
import codeStudioImg from "../../assets/tools/code-studio.jpg";
import resumeAnalyzerImg from "../../assets/tools/resume-analyzer.jpg";
import studyPlannerImg from "../../assets/tools/study-planner.jpg";
import telemetryImg from "../../assets/tools/telemetry.jpg";
import "./ChromaGrid.css";

export const ChromaGrid = ({
  items,
  className = "",
  radius = 300,
  columns = 3,
  rows = 2,
  damping = 0.45,
  fadeOut = 0.6,
  ease = "power3.out",
}) => {
  const rootRef = useRef(null);
  const fadeRef = useRef(null);
  const setX = useRef(null);
  const setY = useRef(null);
  const pos = useRef({ x: 0, y: 0 });
  const navigate = useNavigate(); // 👈 create navigate function

  const demo = [
    {
      image: aiAgentImg,
      title: "AI Agent",
      subtitle: "Streaming SSE + Tool-Calling over your Knowledge Base & Roadmap",
      handle: "SSE · ReAct Tools",
      borderColor: "#ff7a2f",
      gradient: "linear-gradient(180deg, #ffffff 0%, #fffaf6 100%)",
      url: "/tools/aichatbot",
    },
    {
      image: knowledgeHubImg,
      title: "Knowledge Hub (RAG)",
      subtitle: "PDF, Text & YouTube summarizer indexed into Hybrid pgvector RAG",
      handle: "pgvector · RRF",
      borderColor: "#ff7a2f",
      gradient: "linear-gradient(180deg, #ffffff 0%, #fffaf6 100%)",
      url: "/tools/knowledge-hub",
    },
    {
      image: codeStudioImg,
      title: "Code Studio",
      subtitle: "Local repo AI agent with .aiignore permissions, diffs & debugger",
      handle: "Repo Agent",
      borderColor: "#ff7a2f",
      gradient: "linear-gradient(180deg, #ffffff 0%, #fffaf6 100%)",
      url: "/tools/code-studio",
    },
    {
      image: resumeAnalyzerImg,
      title: "Resume & JD Analyzer",
      subtitle: "Schema-validated ATS scoring, skill gaps & live inline editor",
      handle: "Structured JSON",
      borderColor: "#ff7a2f",
      gradient: "linear-gradient(180deg, #ffffff 0%, #fffaf6 100%)",
      url: "/tools/resumeanalyzer",
    },
    {
      image: studyPlannerImg,
      title: "Study Planner",
      subtitle: "AI Roadmaps, Notes/To-Do & Focus Timer in one workspace",
      handle: "Postgres · Auth",
      borderColor: "#ff7a2f",
      gradient: "linear-gradient(180deg, #ffffff 0%, #fffaf6 100%)",
      url: "/tools/study-planner",
    },
    {
      image: telemetryImg,
      title: "AI Gateway & Telemetry",
      subtitle: "Live TTFT, p95 latency, cache hit rate & circuit-breaker health",
      handle: "Observability",
      borderColor: "#ff7a2f",
      gradient: "linear-gradient(180deg, #ffffff 0%, #fffaf6 100%)",
      url: "/tools/telemetry",
    },
  ];

  const data = items?.length ? items : demo;

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    setX.current = gsap.quickSetter(el, "--x", "px");
    setY.current = gsap.quickSetter(el, "--y", "px");
    const { width, height } = el.getBoundingClientRect();
    pos.current = { x: width / 2, y: height / 2 };
    setX.current(pos.current.x);
    setY.current(pos.current.y);
  }, []);

  const moveTo = (x, y) => {
    gsap.to(pos.current, {
      x,
      y,
      duration: damping,
      ease,
      onUpdate: () => {
        setX.current?.(pos.current.x);
        setY.current?.(pos.current.y);
      },
      overwrite: true,
    });
  };

  const handleMove = (e) => {
    const r = rootRef.current.getBoundingClientRect();
    moveTo(e.clientX - r.left, e.clientY - r.top);
    gsap.to(fadeRef.current, { opacity: 0, duration: 0.25, overwrite: true });
  };

  const handleLeave = () => {
    gsap.to(fadeRef.current, {
      opacity: 1,
      duration: fadeOut,
      overwrite: true,
    });
  };

  const handleCardClick = (url) => {
    if (url) navigate(url); // 👈 navigate to route
  };

  const handleCardMove = (e) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    card.style.setProperty("--mouse-x", `${x}px`);
    card.style.setProperty("--mouse-y", `${y}px`);
  };

  return (
    <div
      ref={rootRef}
      className={`chroma-grid ${className}`}
      style={{
        "--r": `${radius}px`,
        "--cols": columns,
        "--rows": rows,
      }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      {data.map((c, i) => (
        <article
          key={i}
          className="chroma-card"
          onMouseMove={handleCardMove}
          onClick={() => handleCardClick(c.url)}
          style={{
            "--card-border": c.borderColor || "transparent",
            "--card-gradient": c.gradient,
            cursor: c.url ? "pointer" : "default",
          }}
        >
          <div className="chroma-img-wrapper">
            <img src={c.image} alt={c.title} loading="lazy" />
          </div>
          <footer className="chroma-info">
            <h3 className="name">{c.title}</h3>
            {c.handle && <span className="handle">{c.handle}</span>}
            <p className="role">{c.subtitle}</p>
          </footer>
        </article>
      ))}
      <div className="chroma-overlay" />
      <div ref={fadeRef} className="chroma-fade" />
    </div>
  );
};

export default ChromaGrid;
