"use client";

import { memo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Camera, Cpu, FileJson, ArrowUpRight, ShieldCheck } from "lucide-react";
import { SAMPLE_LANDMARKS, MESH_CONTOURS } from "./sample-landmarks";

const CALL_OUTS = [
  { label: "Symmetry", value: "94.2%", style: "top-[14%] left-[3%]" },
  { label: "Canthal Tilt", value: "+4.1\u00B0", style: "top-[34%] right-[2%]" },
  { label: "Cervical Alignment", value: "176\u00B0", style: "bottom-[16%] left-[3%]" },
];

const REPORT_ROWS = [
  { label: "Symmetry", value: 94, display: "94.2%" },
  { label: "Jaw / cheek", value: 81, display: "0.81" },
  { label: "Head alignment", value: 88, display: "0.8\u00B0" },
];

const PERMISSIONS = [
  { label: "Latest scan", on: true },
  { label: "Track record", on: true },
  { label: "Routines", on: true },
  { label: "Landmarks", on: false },
];

const PIPELINE = [
  { icon: Camera, title: "Local photo", copy: "Camera or file, read in the browser. No image upload." },
  { icon: Cpu, title: "MediaPipe geometry", copy: "478 landmarks become symmetry, thirds and posture angles." },
  { icon: FileJson, title: "Your AI, connected", copy: "MCP or JSON context for Claude, OpenCode, Cursor and more." },
];

const TILT = "transition-transform duration-500 hover:rotate-0";

function Showcase() {
  const reduce = useReducedMotion();
  const reveal = (delay = 0) =>
    reduce
      ? { initial: false, animate: { opacity: 1, y: 0 } }
      : { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.15 }, transition: { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] } };
  const fade = (delay = 0) =>
    reduce
      ? { initial: false, animate: { opacity: 1 } }
      : { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true, amount: 0.15 }, transition: { duration: 0.5, delay, ease: "easeOut" } };

  return (
    <section id="showcase" className="w-full max-w-6xl mx-auto px-1 md:px-4 mt-24 md:mt-36 scroll-mt-24">
      <motion.div {...reveal(0)} className="flex items-end justify-between gap-6 border-b border-line pb-6 mb-12">
        <div>
          <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-3">Sample report</p>
          <h2 className="font-display text-3xl md:text-5xl text-ink tracking-[-0.02em]">A real face, measured.</h2>
        </div>
        <span className="hidden md:block font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">478 landmarks</span>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-4 items-start">
        {/* Card 1: portrait + mesh */}
        <motion.figure
          {...reveal(0)}
          className={`md:col-span-4 md:-rotate-2 ${TILT} bg-card border border-line rounded-2xl p-2.5 shadow-[0_30px_60px_-30px_rgba(20,20,19,0.45)]`}
        >
          <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-[#EDEAE3]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/sample-face.jpg" alt="Sample biometric face scan - 478 landmarks" className="absolute inset-0 w-full h-full object-cover object-[50%_18%]" />
            <motion.div {...fade(reduce ? 0 : 0.25)} className="absolute inset-0">
              <svg
                viewBox="0 0 1 1"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full"
                style={{ transform: "translate(1.5%, 12%) scale(1.18)", transformOrigin: "50% 28%" }}
                aria-hidden="true"
              >
                {MESH_CONTOURS.map((contour, i) => (
                  <polyline
                    key={i}
                    points={contour.map((idx) => SAMPLE_LANDMARKS[idx].join(",")).join(" ")}
                    fill="none"
                    stroke="#C6A87C"
                    strokeWidth="0.0014"
                    opacity="0.72"
                  />
                ))}
                {SAMPLE_LANDMARKS.filter((_, i) => i % 4 === 0).map(([x, y], i) => (
                  <circle key={i} cx={x} cy={y} r="0.002" fill="#1B3B2B" opacity="0.5" />
                ))}
                <line
                  x1={SAMPLE_LANDMARKS[168][0]} y1="0.04" x2={SAMPLE_LANDMARKS[168][0]} y2="0.96"
                  stroke="#8C5A2B" strokeWidth="0.0009" strokeDasharray="0.006 0.006" opacity="0.55"
                />
              </svg>
              {CALL_OUTS.map((c) => (
                <div key={c.label} className={`absolute ${c.style} bg-card/95 border border-line rounded-lg px-2.5 py-1.5 shadow-card max-w-[46%]`}>
                  <p className="font-mono text-[10px] md:text-sm uppercase tracking-[0.04em] text-ink-soft leading-none">{c.label}</p>
                  <p className="font-mono text-[11px] md:text-sm text-ink tabular mt-1 leading-none">{c.value}</p>
                </div>
              ))}
            </motion.div>
          </div>
          <figcaption className="px-3 py-3 flex items-center justify-between">
            <span className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">SAMPLE SCAN</span>
            <span className="font-mono text-sm text-bronze">01</span>
          </figcaption>
        </motion.figure>

        {/* Card 2: report */}
        <motion.figure
          {...reveal(reduce ? 0 : 0.14)}
          className={`md:col-span-4 md:rotate-2 ${TILT} bg-card border border-line rounded-2xl p-5 md:p-6 shadow-[0_30px_60px_-30px_rgba(20,20,19,0.35)]`}
        >
          <div className="flex items-start justify-between border-b border-line pb-4 mb-4">
            <div>
              <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">Biometric report</p>
              <p className="font-display text-xl text-ink mt-1">Structural read</p>
            </div>
            <span className="font-mono text-2xl text-bronze tabular">7.4</span>
          </div>

          <div className="space-y-4">
            {REPORT_ROWS.map((r) => (
              <div key={r.label}>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="font-mono text-sm uppercase tracking-[0.04em] text-ink-soft">{r.label}</span>
                  <span className="font-mono text-sm text-ink tabular">{r.display}</span>
                </div>
                <div className="h-1 rounded-full bg-black/[0.06] overflow-hidden">
                  <motion.div
                    className="h-full bg-forest"
                    initial={reduce ? false : { width: 0 }}
                    whileInView={{ width: `${r.value}%` }}
                    viewport={{ once: true, amount: 0.35 }}
                    transition={reduce ? { duration: 0 } : { duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 flex items-center gap-2 border-t border-line pt-4">
            <span className="font-mono text-sm text-forest tabular">+2.4%</span>
            <span className="font-mono text-sm text-ink-soft">posture alignment over 14 days</span>
          </div>

          <p className="mt-3 text-sm text-ink-soft leading-relaxed">
            Head alignment is the fastest lever. Symmetry is already strong; keep the camera level between scans.
          </p>
          <p className="mt-4 font-mono text-sm uppercase tracking-[0.06em] text-ink-soft/70">Measured from 478 landmarks</p>
        </motion.figure>

        {/* Card 3: connected */}
        <motion.figure
          {...reveal(reduce ? 0 : 0.28)}
          className={`md:col-span-4 md:-rotate-1 md:mt-10 ${TILT} bg-forest text-white rounded-2xl p-5 md:p-6 shadow-[0_30px_60px_-30px_rgba(27,59,43,0.55)]`}
        >
          <div className="flex items-center justify-between border-b border-white/15 pb-4 mb-4">
            <div>
              <p className="font-mono text-sm uppercase tracking-[0.06em] text-white/60">Agent connected</p>
              <p className="font-display text-xl mt-1">Claude A? OpenCode</p>
            </div>
            <span className="inline-flex items-center gap-2 font-mono text-sm text-white/70">
              <span className="w-2 h-2 rounded-full bg-[#7FB08A]" /> Live
            </span>
          </div>

          <div className="space-y-1">
            {PERMISSIONS.map((p) => (
              <div key={p.label} className="flex items-center justify-between py-1.5 border-b border-white/10 last:border-0">
                <span className="text-sm text-white/80">{p.label}</span>
                <span className={`font-mono text-sm uppercase ${p.on ? "text-[#9CC5A5]" : "text-white/35"}`}>{p.on ? "shared" : "off"}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-white/15 pt-4">
            <p className="font-mono text-sm text-white/50 mb-1">Track record synced</p>
            <p className="font-mono text-sm text-white/85 tabular">12 scans A? 4 routines A? MCP</p>
            <code className="block mt-3 bg-black/20 rounded-lg px-3 py-2 font-mono text-sm text-white/70 break-all">
              /api/mcp A? Bearer l1ft_???
            </code>
          </div>

          <div className="mt-4 flex items-center gap-2 text-white/55">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="font-mono text-sm">Photos never shared</span>
          </div>
        </motion.figure>
      </div>

      {/* How it works */}
      <div className="mt-24 md:mt-32 border-t border-line pt-10">
        <div className="flex items-end justify-between gap-6 mb-8">
          <h3 className="font-display text-2xl md:text-4xl text-ink tracking-[-0.02em]">How it works</h3>
          <a href="/connect" className="inline-flex items-center gap-2 font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink transition-colors">
            Connect <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-black/[0.06] border border-line">
          {PIPELINE.map((step, i) => (
            <div key={step.title} className="bg-canvas p-6 md:p-8">
              <div className="flex items-center justify-between mb-6">
                <span className="w-10 h-10 rounded-full border border-line bg-card flex items-center justify-center text-ink-soft">
                  <step.icon className="w-4 h-4" />
                </span>
                <span className="font-mono text-sm text-bronze tabular">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <h4 className="text-base font-medium text-ink">{step.title}</h4>
              <p className="text-sm text-ink-soft mt-2 leading-relaxed">{step.copy}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default memo(Showcase);
