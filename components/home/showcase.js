"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, Camera, Cpu, FileJson, Check, Copy } from "lucide-react";

const TAB_METRICS = {
  Symmetry: [
    { label: "Left / right balance", value: "92%" },
    { label: "Midline deviation", value: "1.8°" },
    { label: "Eye level offset", value: "2.1 mm" },
  ],
  Thirds: [
    { label: "Upper third", value: "34.2%" },
    { label: "Middle third", value: "33.1%" },
    { label: "Lower third", value: "32.7%" },
  ],
  Posture: [
    { label: "Forward head", value: "12°" },
    { label: "Shoulder tilt", value: "2.1°" },
    { label: "Neck rotation", value: "4°" },
  ],
};

const LANDMARKS = [
  [100, 34], [72, 46], [128, 46], [56, 78], [144, 78], [58, 108], [142, 108],
  [74, 138], [126, 138], [100, 150], [82, 172], [118, 172], [100, 184],
  [84, 60], [116, 60], [88, 88], [112, 88], [100, 116], [100, 132],
];

function Wireframe() {
  return (
    <svg viewBox="0 0 200 240" className="w-full h-full" aria-label="Sample landmark map">
      <defs>
        <pattern id="lm-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="0.5" />
        </pattern>
      </defs>
      <rect width="200" height="240" fill="url(#lm-grid)" className="text-ink" />
      <g stroke="#8C5A2B" fill="none" strokeWidth="0.9" opacity="0.75">
        <path d="M100 22 C63 22 42 55 42 100 C42 152 70 208 100 214 C130 208 158 152 158 100 C158 55 137 22 100 22 Z" />
        <path d="M100 22 V214" strokeDasharray="2 3" opacity="0.5" />
        <path d="M42 100 H158" strokeDasharray="2 3" opacity="0.35" />
        <path d="M72 46 L56 78 L58 108 L74 138 L82 172" />
        <path d="M128 46 L144 78 L142 108 L126 138 L118 172" />
        <path d="M84 60 L88 88 L100 116 L100 132" />
        <path d="M116 60 L112 88 L100 116" />
        <path d="M82 172 Q100 184 118 172" />
      </g>
      {LANDMARKS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 5 === 0 ? 2.2 : 1.4} fill={i % 5 === 0 ? "#1B3B2B" : "#8C5A2B"} opacity="0.9" />
      ))}
      <g fontFamily="monospace" fontSize="6" fill="#47443E" opacity="0.7">
        <text x="12" y="24">L</text>
        <text x="184" y="24">R</text>
        <text x="12" y="232">19 points · sample</text>
      </g>
    </svg>
  );
}

const PIPELINE = [
  {
    icon: Camera,
    title: "Local camera or photo upload",
    copy: "The image is read in your browser and never sent to a server.",
  },
  {
    icon: Cpu,
    title: "Instant MediaPipe geometry",
    copy: "19 landmark points become symmetry, thirds and posture angles in milliseconds.",
  },
  {
    icon: FileJson,
    title: "Structured metrics to your agent",
    copy: "Export clean JSON or markdown to ChatGPT, Claude, DeepSeek or OpenCode.",
  },
];

const AGENTS = ["ChatGPT", "Claude", "DeepSeek", "OpenCode"];

const ROUTINE_ITEMS = [
  { name: "Morning posture reset", meta: "5 min · neck + shoulders" },
  { name: "Nasal breathing block", meta: "10 min · seated" },
  { name: "Desk ergonomic check", meta: "2 min · desk height" },
];

export default function Showcase() {
  const [tab, setTab] = useState("Symmetry");
  const [copied, setCopied] = useState(false);
  const [checked, setChecked] = useState([true, false, false]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText("L1FT context: goal Structure, symmetry 92%, jawline 7.9. Build a 2-week routine.");
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section id="showcase" className="w-full max-w-6xl mx-auto px-1 md:px-4 mt-28 md:mt-40 scroll-mt-24">
      <div className="flex items-end justify-between gap-6 border-b border-line pb-6 mb-10">
        <div>
          <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-3">Product</p>
          <h2 className="font-display text-3xl md:text-5xl text-ink tracking-[-0.02em]">See the analysis before you start.</h2>
        </div>
        <span className="hidden md:block font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">Sample data</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Preview 1 */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="lg:col-span-7 bg-card border border-line rounded-2xl overflow-hidden"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <div className="p-6 md:p-8">
              <div className="flex items-center justify-between mb-6">
                <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Landmark map</p>
                <span className="font-mono text-sm text-bronze">01</span>
              </div>
              <div className="aspect-square rounded-xl border border-line bg-canvas overflow-hidden">
                <Wireframe />
              </div>
            </div>
            <div className="p-6 md:p-8 border-t sm:border-t-0 sm:border-l border-line flex flex-col">
              <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft mb-4">Metrics</p>
              <div className="flex flex-wrap gap-2 mb-6">
                {Object.keys(TAB_METRICS).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    aria-pressed={tab === t}
                    className={`px-3 py-2 rounded-full font-mono text-sm uppercase tracking-[0.06em] border transition-colors ${
                      tab === t
                        ? "bg-forest text-white border-forest"
                        : "bg-canvas text-ink-soft border-line hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="space-y-0" aria-live="polite">
                {TAB_METRICS[tab].map((m) => (
                  <div key={m.label} className="flex items-baseline justify-between gap-4 py-4 border-b border-line last:border-0">
                    <span className="text-sm text-ink-soft leading-snug">{m.label}</span>
                    <span className="font-mono text-lg text-ink tabular shrink-0">{m.value}</span>
                  </div>
                ))}
              </div>
              <p className="mt-auto pt-6 text-sm text-ink-soft leading-relaxed">
                Geometry only. No identity recognition, no image storage.
              </p>
            </div>
          </div>
        </motion.div>

        {/* Preview 2 */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="lg:col-span-5 bg-card border border-line rounded-2xl p-6 md:p-8 flex flex-col"
        >
          <div className="flex items-center justify-between mb-8">
            <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">How it works</p>
            <span className="font-mono text-sm text-bronze">02</span>
          </div>
          <ol className="relative space-y-8">
            <span className="absolute left-[19px] top-2 bottom-2 w-px bg-line" aria-hidden="true" />
            {PIPELINE.map((step, i) => (
              <li key={step.title} className="relative flex gap-5">
                <span className="relative z-10 w-10 h-10 shrink-0 rounded-full border border-line bg-card flex items-center justify-center text-ink-soft">
                  <step.icon className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-mono text-sm text-bronze mb-1.5 tabular">{String(i + 1).padStart(2, "0")}</p>
                  <h3 className="text-base font-medium text-ink leading-snug">{step.title}</h3>
                  <p className="text-sm text-ink-soft mt-1.5 leading-relaxed">{step.copy}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-auto pt-8">
            <div className="flex items-center justify-between gap-4 border-t border-line pt-5">
              <span className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">Processed on device</span>
              <span className="inline-flex items-center gap-2 font-mono text-sm text-forest">
                <span className="w-2 h-2 rounded-full bg-emerald" /> 0 uploads
              </span>
            </div>
          </div>
        </motion.div>

        {/* Preview 3 */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.12 }}
          className="lg:col-span-12 bg-card border border-line rounded-2xl overflow-hidden"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2">
            <div className="p-6 md:p-8 border-b lg:border-b-0 lg:border-r border-line">
              <div className="flex items-center justify-between mb-6">
                <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Agent context</p>
                <button
                  onClick={copy}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-forest" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="bg-canvas border border-line rounded-xl p-5 overflow-x-auto font-mono text-sm leading-relaxed text-ink">
{`## L1FT scan context
Goal: Structure
Symmetry: 92%  Jawline: 7.9
Posture: forward head 12°

## Active routines
- Morning posture reset
- Nasal breathing block

## Request
Build a 2-week plan from this.`}
              </pre>
              <div className="flex flex-wrap gap-2 mt-5">
                {AGENTS.map((a) => (
                  <a
                    key={a}
                    href="https://github.com/carnoba/L1FT-Rmastered#readme"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
                  >
                    {a} <ArrowUpRight className="w-3 h-3" />
                  </a>
                ))}
              </div>
            </div>

            <div className="p-6 md:p-8">
              <div className="flex items-center justify-between mb-6">
                <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Today&apos;s routine</p>
                <span className="font-mono text-sm text-bronze tabular">
                  {checked.filter(Boolean).length}/{ROUTINE_ITEMS.length}
                </span>
              </div>
              <div className="space-y-3">
                {ROUTINE_ITEMS.map((item, i) => (
                  <button
                    key={item.name}
                    onClick={() => setChecked((prev) => prev.map((v, j) => (j === i ? !v : v)))}
                    className={`w-full flex items-center gap-4 p-4 rounded-xl border text-left transition-colors ${
                      checked[i] ? "bg-forest border-forest text-white" : "bg-card border-line text-ink hover:border-line-strong"
                    }`}
                  >
                    <span className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                      checked[i] ? "border-white/40 bg-white/10" : "border-line"
                    }`}>
                      {checked[i] && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium truncate">{item.name}</span>
                      <span className={`block font-mono text-sm mt-0.5 ${checked[i] ? "text-white/70" : "text-ink-soft"}`}>{item.meta}</span>
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-6 h-2 rounded-full bg-black/[0.06] overflow-hidden">
                <div
                  className="h-full bg-forest transition-all duration-500"
                  style={{ width: `${(checked.filter(Boolean).length / ROUTINE_ITEMS.length) * 100}%` }}
                />
              </div>
              <p className="mt-4 text-sm text-ink-soft leading-relaxed">
                Routines sync to your agent as clean JSON - no XP, no points, just the work.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
