"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, Timer } from "lucide-react";

const RADIUS = 15.5;
const CIRC = 2 * Math.PI * RADIUS;

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

function playChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * 0.18;
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch {
    /* audio unavailable: completion still logs */
  }
}

export default function TaskTimer({ task, onFinish, done = false }) {
  const [minutes, setMinutes] = useState(5);
  const [seconds, setSeconds] = useState(0);
  const [remaining, setRemaining] = useState(300);
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  const total = Math.max(1, minutes * 60 + seconds);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (running && remaining === 0) {
      setRunning(false);
      playChime();
      finishRef.current?.(total);
    }
  }, [remaining, running, total]);

  const applyDuration = (m, s) => {
    setMinutes(m);
    setSeconds(s);
    if (!running) setRemaining(m * 60 + s);
  };

  const progress = 1 - remaining / total;

  return (
    <div className={`rounded-xl border transition-colors ${expanded ? "border-line-strong bg-canvas" : "border-line bg-card"}`}>
      <button
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full flex items-center gap-3 p-3 text-left"
      >
        <span className="relative w-10 h-10 shrink-0">
          <svg viewBox="0 0 36 36" className="w-10 h-10 -rotate-90">
            <circle cx="18" cy="18" r={RADIUS} fill="none" stroke="currentColor" strokeWidth="2" className="text-line" />
            <circle
              cx="18"
              cy="18"
              r={RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * progress}
              className="text-forest transition-all duration-500"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center">
            {done ? <Timer className="w-3.5 h-3.5 text-forest" /> : <span className="w-1.5 h-1.5 rounded-full bg-bronze" />}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-ink truncate">{task}</span>
          <span className="block font-mono text-sm text-ink-soft tabular mt-0.5">
            {remaining === 0 ? "Done · check-in logged" : `${fmt(remaining)} ${running ? "running" : "ready"}`}
          </span>
        </span>
      </button>

      {expanded && (
        <div className="px-3 pb-3">
          <div className="flex items-center gap-2 mb-3">
            <label className="flex items-center gap-1 font-mono text-sm text-ink-soft">
              <input
                type="number"
                min="0"
                max="120"
                value={minutes}
                disabled={running}
                onChange={(e) => applyDuration(Math.max(0, Number(e.target.value) || 0), seconds)}
                className="w-14 bg-card border border-line rounded-lg px-2 py-1.5 text-ink text-sm tabular focus:outline-none focus:border-line-strong disabled:opacity-50"
                aria-label="Timer minutes"
              />
              min
            </label>
            <label className="flex items-center gap-1 font-mono text-sm text-ink-soft">
              <input
                type="number"
                min="0"
                max="59"
                value={seconds}
                disabled={running}
                onChange={(e) => applyDuration(minutes, Math.min(59, Math.max(0, Number(e.target.value) || 0)))}
                className="w-14 bg-card border border-line rounded-lg px-2 py-1.5 text-ink text-sm tabular focus:outline-none focus:border-line-strong disabled:opacity-50"
                aria-label="Timer seconds"
              />
              sec
            </label>
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={() => setRunning((v) => !v)}
                disabled={remaining === 0}
                aria-label={running ? "Pause timer" : "Start timer"}
                className="w-9 h-9 rounded-full bg-forest text-white flex items-center justify-center hover:bg-[#254D38] disabled:opacity-40 transition-colors"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <button
                onClick={() => { setRunning(false); setRemaining(total); }}
                aria-label="Reset timer"
                className="w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="h-1.5 rounded-full bg-black/[0.06] overflow-hidden">
            <div className="h-full bg-forest transition-all duration-500" style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}
