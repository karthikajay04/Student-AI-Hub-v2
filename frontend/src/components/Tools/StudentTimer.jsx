import React, { useEffect, useState } from "react";
import { Play, Pause, RotateCcw, Volume2, VolumeX, CheckCircle2 } from "lucide-react";

const PRESETS = [
  { label: "25 / 5", study: 25, brk: 5 },
  { label: "50 / 10", study: 50, brk: 10 },
  { label: "90 / 15", study: 90, brk: 15 },
];

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(528, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.85);
  } catch {
    // ignore Web Audio restriction
  }
}

export default function StudentTimer() {
  const [studyDuration, setStudyDuration] = useState(25);
  const [breakDuration, setBreakDuration] = useState(5);
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState("study"); // 'study' | 'break'
  const [soundOn, setSoundOn] = useState(true);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [statusBanner, setStatusBanner] = useState("");

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (seconds === 0 && running) {
      setRunning(false);
      if (soundOn) playSoftChime();
      if (mode === "study") {
        setCompletedSessions((c) => c + 1);
      }
      const nextMode = mode === "study" ? "break" : "study";
      const nextDuration = (nextMode === "study" ? studyDuration : breakDuration) * 60;
      setStatusBanner(
        `${mode === "study" ? "Focus" : "Break"} block complete. Ready for ${
          nextMode === "study" ? "focus" : "break"
        }.`
      );
      setMode(nextMode);
      setSeconds(nextDuration);
    }
  }, [seconds, mode, running, studyDuration, breakDuration, soundOn]);

  const applyPreset = (study, brk) => {
    setRunning(false);
    setStudyDuration(study);
    setBreakDuration(brk);
    setMode("study");
    setSeconds(study * 60);
    setStatusBanner("");
  };

  const selectMode = (nextMode) => {
    setRunning(false);
    setMode(nextMode);
    setSeconds((nextMode === "study" ? studyDuration : breakDuration) * 60);
    setStatusBanner("");
  };

  const resetTimer = () => {
    setRunning(false);
    setSeconds((mode === "study" ? studyDuration : breakDuration) * 60);
    setStatusBanner("");
  };

  const totalSec = Math.max(1, (mode === "study" ? studyDuration : breakDuration) * 60);
  const progressPct = Math.min(100, Math.max(0, ((totalSec - seconds) / totalSec) * 100));
  const minutesPart = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secondsPart = String(seconds % 60).padStart(2, "0");

  return (
    <div className="p-6 sm:p-8 flex flex-col items-center">
      <div className="w-full max-w-md bg-[#0f0f10] border border-white/[0.08] rounded-xl p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex bg-[#19191b] border border-white/[0.08] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => selectMode("study")}
              className={`h-7 px-3 rounded-md text-xs font-medium transition-colors duration-150 ${
                mode === "study"
                  ? "bg-[#232325] text-[#ededed]"
                  : "text-[#85858b] hover:text-[#ededed]"
              }`}
            >
              Focus
            </button>
            <button
              type="button"
              onClick={() => selectMode("break")}
              className={`h-7 px-3 rounded-md text-xs font-medium transition-colors duration-150 ${
                mode === "break"
                  ? "bg-[#232325] text-[#ededed]"
                  : "text-[#85858b] hover:text-[#ededed]"
              }`}
            >
              Break
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-[#85858b]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#4cc38a]" strokeWidth={1.5} />
              {completedSessions} done
            </span>
            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              title={soundOn ? "Mute completion chime" : "Enable completion chime"}
              className="p-1.5 rounded-md bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[#85858b] hover:text-[#ededed] transition-colors duration-150"
            >
              {soundOn ? (
                <Volume2 className="w-3.5 h-3.5" strokeWidth={1.5} />
              ) : (
                <VolumeX className="w-3.5 h-3.5" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>

        {statusBanner && (
          <div className="text-xs text-[#4cc38a] bg-[#19191b] border border-[#4cc38a]/30 rounded-lg px-3 py-2 text-center">
            {statusBanner}
          </div>
        )}

        <div className="text-center space-y-3 py-2">
          <p className="font-mono text-6xl font-medium tracking-tight text-[#ededed] tabular-nums">
            {minutesPart}:{secondsPart}
          </p>
          <div className="w-full h-1.5 bg-[#19191b] rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                mode === "study" ? "bg-[#3b82f6]" : "bg-[#4cc38a]"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              setStatusBanner("");
              setRunning((v) => !v);
            }}
            className="h-9 px-5 rounded-lg bg-[#ededed] hover:bg-white text-[#141415] text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150"
          >
            {running ? (
              <Pause className="w-3.5 h-3.5" strokeWidth={1.5} />
            ) : (
              <Play className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
            {running ? "Pause" : "Start"}
          </button>
          <button
            type="button"
            onClick={resetTimer}
            className="h-9 px-3.5 rounded-lg bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[#ededed] text-xs font-medium inline-flex items-center gap-1.5 transition-colors duration-150"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            Reset
          </button>
        </div>

        <div className="pt-4 border-t border-white/[0.06] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#85858b]">Presets (min)</span>
            <div className="flex gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p.study, p.brk)}
                  className="h-7 px-2.5 rounded-md bg-[#19191b] hover:bg-[#232325] border border-white/[0.08] text-[11px] font-mono tabular-nums text-[#a1a1a6] hover:text-[#ededed] transition-colors duration-150"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="study-min" className="text-[11px] text-[#85858b]">
                Focus minutes
              </label>
              <input
                id="study-min"
                type="number"
                min={1}
                max={180}
                value={studyDuration}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(180, parseInt(e.target.value, 10) || 1));
                  setStudyDuration(val);
                  if (mode === "study" && !running) setSeconds(val * 60);
                }}
                className="w-full h-8 px-2.5 bg-[#19191b] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg text-xs font-mono tabular-nums text-[#ededed] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="break-min" className="text-[11px] text-[#85858b]">
                Break minutes
              </label>
              <input
                id="break-min"
                type="number"
                min={1}
                max={60}
                value={breakDuration}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(60, parseInt(e.target.value, 10) || 1));
                  setBreakDuration(val);
                  if (mode === "break" && !running) setSeconds(val * 60);
                }}
                className="w-full h-8 px-2.5 bg-[#19191b] border border-white/[0.08] focus:border-[#3b82f6] rounded-lg text-xs font-mono tabular-nums text-[#ededed] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
