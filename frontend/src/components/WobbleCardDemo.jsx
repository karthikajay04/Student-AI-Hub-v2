"use client";

import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Cpu, Database, ShieldCheck, Layers } from "lucide-react";

const PILLARS = [
  {
    icon: Cpu,
    title: "Resilient Multi-LLM Gateway",
    body: "Automatic failover across Gemini, OpenRouter (Muse Ember, Nemotron 3.5, Gemma 4), and local Ollama with per-provider circuit breakers and user-scoped LRU caching.",
  },
  {
    icon: Database,
    title: "Hybrid RAG Pipeline",
    body: "Combines pgvector semantic embeddings with PostgreSQL full-text search, re-ranked via Reciprocal Rank Fusion (RRF) for grounded citations.",
  },
  {
    icon: ShieldCheck,
    title: "AES-256-GCM BYOK Vault",
    body: "Bring your own API keys encrypted at rest with authenticated AES-256-GCM, strict user_id IDOR guards, and sandboxed client code execution.",
  },
  {
    icon: Layers,
    title: "Keep-Alive Split Workbench",
    body: "Switch between all 8 modules without losing state—or run two tools side-by-side while streams, timers, and local repo diffs stay alive.",
  },
];

export function WobbleCardDemo() {
  return (
    <div
      className="min-h-screen w-full pt-10 pb-20 px-5 sm:px-8 lg:px-14 text-[#171717]"
      style={{
        fontFamily: "'Onest', 'IBM Plex Sans', sans-serif",
        background:
          "radial-gradient(ellipse 60% 50% at 80% 10%, rgba(255,122,47,0.07) 0%, transparent 70%), radial-gradient(ellipse 50% 40% at 15% 0%, rgba(255,255,255,0.9) 0%, transparent 70%), #f8f7f3",
      }}
    >
      <div className="max-w-5xl mx-auto space-y-12">
        <header className="space-y-4 max-w-3xl">
          <p className="flex items-center gap-2.5 text-[11px] font-medium tracking-[0.2em] uppercase text-[#74716c]">
            <span className="size-2 rounded-full bg-[#ff7a2f] shadow-[0_0_0_4px_rgba(255,122,47,0.14)]" />
            About Student AI Hub V2
          </p>
          <h1 className="text-4xl sm:text-5xl font-normal tracking-[-0.035em] leading-[1.08] text-[#171717]">
            Built to end the chaos of switching between{" "}
            <span className="text-[#ff7a2f]">dozens of tools.</span>
          </h1>
          <p className="text-base sm:text-lg text-[#74716c] leading-relaxed">
            Student AI Hub unifies an Applied-AI agent, Hybrid RAG knowledge base, local repository Code Studio, mastery-gated Blind 75 Interview Prep, ATS Resume Studio, and Socket.IO TeamSpace into one coherent platform.
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PILLARS.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="rounded-2xl border border-[#d9d6d0] bg-white/85 backdrop-blur-md p-6 space-y-3 shadow-[0_12px_30px_-22px_rgba(90,78,62,0.28)]"
            >
              <span className="size-10 rounded-xl bg-[#f8f7f3] border border-[#d9d6d0] inline-flex items-center justify-center">
                <Icon className="size-5 text-[#ff7a2f]" strokeWidth={1.6} />
              </span>
              <h2 className="text-lg font-semibold tracking-[-0.015em] text-[#171717]">
                {title}
              </h2>
              <p className="text-sm text-[#74716c] leading-relaxed">{body}</p>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-[#d9d6d0] bg-white/85 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#171717]">
              Ready to explore the workbench?
            </h2>
            <p className="text-sm text-[#74716c]">
              Sign in with Google or email, connect your own API key or local Ollama instance, and start building.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/tools"
              className="h-11 px-6 rounded-full bg-[#ff7a2f] hover:bg-[#ea681e] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              Launch Workspace
              <ArrowRight className="size-4" />
            </Link>
            <Link
              to="/contact"
              className="h-11 px-5 rounded-full border border-[#d9d6d0] bg-white hover:border-[#171717] text-[#171717] text-sm font-medium inline-flex items-center transition-colors"
            >
              Contact us
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
