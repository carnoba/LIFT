"use client";

import { motion, AnimatePresence } from "framer-motion";
import { STAGGER_CHILDREN_VARIANTS, FADE_UP_ANIMATION_VARIANTS } from "@/lib/constants";
import { RefreshCcw, Share2, X as CloseIcon, ArrowLeft, ArrowRight, Copy, Check, ArrowUpRight } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, useEffect } from "react";
import { buildAgentContext } from "@/lib/agent-context";
import QuickConnect from "@/components/connect/quick-connect";
const ByokCoach = dynamic(() => import("@/components/coach/byok-coach"), { ssr: false });
import { readLocal } from "@/lib/local-store";

const ShareCard = dynamic(() => import("./share-card"), { ssr: false });

function MetricRow({ label, status, display, bar = 0, note }) {
  const width = Math.max(0, Math.min(100, bar));
  return (
    <motion.div variants={FADE_UP_ANIMATION_VARIANTS} className="py-4 border-b border-line last:border-0">
      <div className="flex items-baseline justify-between gap-4 mb-3">
        <span className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">{label}</span>
        <div className="flex items-baseline gap-3">
          {status && status !== display && <span className="text-sm text-ink/80">{status}</span>}
          <span className="font-mono text-sm text-bronze tabular">{display}</span>
        </div>
      </div>
      <div className="h-px w-full bg-black/[0.06] relative">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${width}%` }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-y-0 left-0 bg-bronze"
        />
      </div>
      {note && <p className="text-sm text-ink-soft mt-2 leading-relaxed">{note}</p>}
    </motion.div>
  );
}

function LandmarkGlow({ image, result, isSticky = false }) {
  const landmarks = result.rawLandmarks || [];
  return (
    <div className={`relative overflow-hidden border border-line bg-black ${isSticky ? "rounded-xl" : "rounded-2xl"}`}>
      <img
        src={image}
        alt="Analysis subject"
        className={`w-full object-cover grayscale contrast-[1.05] opacity-80 ${isSticky ? "aspect-square max-h-24" : "aspect-[4/5]"}`}
      />
      {landmarks.length > 0 && !isSticky && (
        <svg viewBox="0 0 1 1" className="absolute inset-0 w-full h-full pointer-events-none">
          <path
            d={`M ${landmarks[10].x} ${landmarks[10].y} L ${landmarks[152].x} ${landmarks[152].y} M ${landmarks[234].x} ${landmarks[234].y} L ${landmarks[454].x} ${landmarks[454].y}`}
            stroke="#C6A87C"
            strokeWidth="0.0012"
            fill="none"
            opacity="0.55"
          />
          {landmarks.slice(0, 60).map((l, i) =>
            i % 4 === 0 ? <circle key={i} cx={l.x} cy={l.y} r="0.0012" fill="#C6A87C" opacity="0.45" /> : null
          )}
        </svg>
      )}
      {!isSticky && (
        <div className="absolute top-4 left-4 px-3 py-2 bg-black/55 border border-white/20 rounded-full flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-bronze" />
          <span className="font-mono text-sm uppercase tracking-[0.06em] text-ink/80">Landmark map</span>
        </div>
      )}
    </div>
  );
}

export default function ResultsView({ result, image, date, onReset }) {
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const [exportMarkdown, setExportMarkdown] = useState("");
  const [copied, setCopied] = useState(false);
  const [showStickyPreview, setShowStickyPreview] = useState(false);
  const [hasByok, setHasByok] = useState(false);

  useEffect(() => {
    setHasByok(!!readLocal("byok", null)?.key);
  }, []);

  const openExport = () => {
    const { markdown } = buildAgentContext({
      scan: { analysis: result, timestamp: Date.now() },
      goal: readLocal("goal", "Structure"),
      routines: readLocal("habits", []),
    });
    setExportMarkdown(markdown);
    setExportOpen(true);
  };

  const copyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportMarkdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const launchAgent = async (agent) => {
    const prompt = encodeURIComponent(exportMarkdown);
    if (agent === "ChatGPT") window.open(`https://chatgpt.com/?q=${prompt}`, "_blank", "noopener");
    else if (agent === "Claude") window.open(`https://claude.ai/new?q=${prompt}`, "_blank", "noopener");
    else {
      try { await navigator.clipboard.writeText(exportMarkdown); } catch {}
      window.open("https://chat.deepseek.com/", "_blank", "noopener");
    }
  };

  const metrics = result.metrics || {
    symmetry_balance: "Balanced",
    feature_definition: "Defined",
    overall_harmony: "Balanced",
  };

  useEffect(() => {
    const handleScroll = () => {
      if (window.innerWidth < 1024) setShowStickyPreview(window.scrollY > 400);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const report = Array.isArray(result.report) ? result.report : [];
  const legacyRows = [
    { key: "symmetry", label: "Symmetry balance", status: metrics.symmetry_balance, score: result.symmetry?.score },
    { key: "jaw", label: "Feature definition", status: metrics.feature_definition, score: result.jawline?.score },
    { key: "harmony", label: "Overall harmony", status: metrics.overall_harmony, score: result.eyes?.score },
  ]
    .filter((r) => typeof r.score === "number")
    .map((r) => ({ ...r, display: r.score.toFixed(1), bar: r.score * 10 }));
  const rows = report.length ? report : legacyRows;
  const overall = result.overall_score != null
    ? Number(result.overall_score).toFixed(1)
    : rows.length
      ? (rows.reduce((sum, r) => sum + (r.score || 0), 0) / rows.length).toFixed(1)
      : "–";

  return (
    <motion.div
      className="w-full max-w-6xl mx-auto py-8 md:py-10 px-1 md:px-4"
      initial="hidden"
      animate="show"
      variants={STAGGER_CHILDREN_VARIANTS}
    >
      <AnimatePresence>
        {showStickyPreview && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-20 right-4 z-40 lg:hidden w-20 border border-line rounded-xl overflow-hidden shadow-panel bg-black"
          >
            <LandmarkGlow image={image} result={result} isSticky={true} />
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div variants={FADE_UP_ANIMATION_VARIANTS} className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10 border-b border-line pb-6">
        <button
          onClick={onReset}
          className="inline-flex items-center gap-2 font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </button>
        <div className="flex items-center gap-3">
          <button
            onClick={onReset}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-line text-ink-soft font-mono text-sm uppercase tracking-[0.18em] hover:text-ink hover:border-line-strong transition-colors"
          >
            <RefreshCcw className="w-3.5 h-3.5" /> New scan
          </button>
          <button
            onClick={() => setConnectOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-line text-ink-soft font-mono text-sm uppercase tracking-[0.06em] hover:text-ink hover:border-line-strong transition-colors"
          >
            Connect
          </button>
          {hasByok && (
            <button
              onClick={() => setCoachOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-colors"
            >
              Ask Coach
            </button>
          )}
          <button
            onClick={openExport}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-line text-ink-soft font-mono text-sm uppercase tracking-[0.06em] hover:text-ink hover:border-line-strong transition-colors"
          >
            <ArrowUpRight className="w-3.5 h-3.5" /> Export
          </button>
          <button
            onClick={() => setShareModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-bronze transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" /> Share
          </button>
        </div>
      </motion.div>

      <QuickConnect open={connectOpen} onClose={() => setConnectOpen(false)} result={result} />
      <ByokCoach open={coachOpen} onClose={() => setCoachOpen(false)} result={result} />

      <AnimatePresence>
        {exportOpen && (
          <div className="fixed inset-0 z-[210]">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setExportOpen(false)}
              className="absolute inset-0 bg-ink/40"
            />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
              role="dialog"
              aria-modal="true"
              aria-label="Quick export"
              className="absolute right-0 top-0 bottom-0 w-full sm:w-[420px] bg-card border-l border-line p-6 md:p-8 overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-1">Quick export</p>
                  <h3 className="font-display text-2xl text-ink tracking-[-0.01em]">Send to your agent</h3>
                </div>
                <button
                  onClick={() => setExportOpen(false)}
                  aria-label="Close export drawer"
                  className="w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>

              <pre className="bg-canvas border border-line rounded-xl p-4 font-mono text-sm leading-relaxed text-ink whitespace-pre-wrap max-h-[260px] overflow-y-auto mb-5">
                {exportMarkdown}
              </pre>

              <button
                onClick={copyExport}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-colors mb-2"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? "Copied" : "Copy Context Markdown"}
              </button>
              {["ChatGPT", "Claude", "DeepSeek"].map((a) => (
                <button
                  key={a}
                  onClick={() => launchAgent(a)}
                  className="w-full inline-flex items-center justify-between gap-2 px-4 py-3 rounded-full border border-line text-ink font-mono text-sm uppercase tracking-[0.06em] hover:border-line-strong transition-colors mt-2"
                >
                  Open in {a} <ArrowUpRight className="w-4 h-4 text-bronze" />
                </button>
              ))}
              <p className="text-sm text-ink-soft mt-5 leading-relaxed">
                DeepSeek has no prompt parameter, so the context is copied to your clipboard first.
              </p>
              <Link href="/connect" className="inline-flex items-center gap-1.5 mt-5 font-mono text-sm uppercase tracking-[0.06em] text-bronze hover:underline">
                More ways to connect <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>


      <AnimatePresence>
        {shareModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/80" onClick={() => setShareModalOpen(false)} />
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} className="relative z-[210] w-full max-w-lg bg-card rounded-2xl border border-line p-6 md:p-8">
              <button onClick={() => setShareModalOpen(false)} className="absolute top-5 right-5 w-9 h-9 border border-line rounded-full flex items-center justify-center text-ink-soft hover:text-ink transition-colors">
                <CloseIcon className="w-4 h-4" />
              </button>
              <p className="font-mono text-sm uppercase tracking-[0.1em] text-bronze mb-3">Export</p>
              <h2 className="text-2xl font-display text-ink mb-6">Share card</h2>
              <ShareCard result={result} image={image} date={date} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <div className="col-span-1 lg:col-span-5 space-y-8">
          <motion.div variants={FADE_UP_ANIMATION_VARIANTS}>
            <LandmarkGlow image={image} result={result} />
          </motion.div>

          {result.skin?.findings && (
            <motion.div variants={FADE_UP_ANIMATION_VARIANTS} className="border border-line rounded-2xl p-6 bg-card">
              <div className="flex items-center justify-between mb-4">
                <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Skin &amp; surface audit</p>
                <span className="font-mono text-sm text-bronze tabular">{result.skin.clarity}/10</span>
              </div>
              <ul className="space-y-3">
                {result.skin.findings.map((f) => (
                  <li key={f.key} className="flex items-start gap-3">
                    <span className={`mt-2 w-1.5 h-1.5 rounded-full shrink-0 ${f.severity === "none" ? "bg-emerald" : f.severity === "moderate" ? "bg-crimson" : "bg-amber"}`} />
                    <div>
                      <p className="text-sm text-ink">{f.label}</p>
                      <p className="text-sm text-ink-soft mt-0.5 leading-relaxed">{f.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-ink-soft mt-4 leading-relaxed border-t border-line pt-3">{result.skin.caveat}</p>
            </motion.div>
          )}

          {result.precision_note && (
            <p className="font-mono text-sm text-ink-soft border border-line rounded-xl px-4 py-3 bg-canvas leading-relaxed">{result.precision_note}</p>
          )}

          <motion.div variants={FADE_UP_ANIMATION_VARIANTS} className="border border-line rounded-2xl p-6 bg-canvas">
            <div className="flex items-baseline justify-between mb-6">
              <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Measurements</p>
              <p className="font-mono text-sm text-ink-soft tabular">index <span className="text-bronze ml-2">{overall}</span></p>
            </div>
            {rows.map((m) => (
              <MetricRow key={m.key} label={m.label} status={m.status} display={m.display} bar={m.bar} note={m.note} />
            ))}
          </motion.div>
        </div>

        <div className="col-span-1 lg:col-span-7 space-y-8">
          <motion.div variants={FADE_UP_ANIMATION_VARIANTS} className="border border-line rounded-2xl p-7 md:p-10 bg-[#FBFAF7]">
            <div className="flex items-center gap-4 mb-8">
              <span className="font-mono text-sm uppercase tracking-[0.1em] text-bronze">Profile</span>
              <span className="h-px flex-1 bg-line" />
              <span className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft tabular">verified</span>
            </div>

            <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft mb-4">Aesthetic archetype</p>
            <h2 className="font-display text-4xl md:text-6xl text-ink tracking-[-0.02em] leading-[0.95] mb-8">
              {result.aesthetic_profile?.archetype || "Unclassified"}.
            </h2>

            <p className="text-ink-soft text-base md:text-lg leading-relaxed max-w-2xl border-l border-bronze/40 pl-5">
              {result.coach_notes || "Measurements recorded. Symmetry and definition readings are ready to export or track in a routine."}
            </p>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft mb-4">Strengths</p>
                <ul className="space-y-3">
                  {(result.aesthetic_profile?.strengths?.length ? result.aesthetic_profile.strengths : ["Awaiting analysis"]).map((s, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-ink/85">
                      <span className="mt-2 w-1 h-1 rounded-full bg-bronze shrink-0" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft mb-4">Focus areas</p>
                <ul className="space-y-3">
                  {(result.aesthetic_profile?.growth_areas?.length ? result.aesthetic_profile.growth_areas : ["Awaiting analysis"]).map((g, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-ink-soft">
                      <span className="mt-2 w-1 h-1 rounded-full bg-white/30 shrink-0" />
                      <span>{g}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-line flex flex-wrap gap-x-8 gap-y-3 font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">
              <span>Private record</span>
              <span className="tabular">Landmarks indexed</span>
            </div>
          </motion.div>

          <motion.div variants={FADE_UP_ANIMATION_VARIANTS}>
            <Link
              href="/connect"
              className="group flex flex-col md:flex-row md:items-center justify-between gap-6 p-7 md:p-8 rounded-2xl border border-line bg-card hover:border-bronze/30 transition-colors duration-300"
            >
              <div>
                <p className="font-mono text-sm uppercase tracking-[0.1em] text-bronze mb-3">Next step</p>
                <h3 className="font-display text-2xl md:text-3xl text-ink tracking-[-0.01em]">Take this to your agent</h3>
                <p className="text-ink-soft text-sm mt-2 max-w-md">Turn this reading into a routine with ChatGPT, Claude, DeepSeek or your own agent.</p>
              </div>
              <div className="inline-flex items-center gap-3 font-mono text-sm uppercase tracking-[0.06em] text-ink self-start md:self-auto">
                <span>Open Connect</span>
                <span className="w-10 h-10 rounded-full border border-line flex items-center justify-center group-hover:bg-forest group-hover:text-ink transition-all duration-300">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </Link>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
