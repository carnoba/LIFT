"use client";

import { memo } from "react";
import { motion } from "framer-motion";
import { FADE_DOWN_ANIMATION_VARIANTS } from "@/lib/constants";
import { useUIStore } from "@/lib/store";
import { ArrowRight, ArrowUpRight, ScanFace } from "lucide-react";
import Link from "next/link";

const GITHUB = "https://github.com/carnoba/L1FT-Rmastered";

function Hero() {
  const setUploadOpen = useUIStore((s) => s.setUploadModalOpen);

  return (
    <motion.div
      className="z-10 w-full max-w-5xl px-2 md:px-0 flex flex-col items-start text-left"
      initial="hidden"
      whileInView="show"
      animate="show"
      viewport={{ once: true }}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: 0.14, delayChildren: 2.5 } },
      }}
    >
      <motion.div variants={FADE_DOWN_ANIMATION_VARIANTS} className="flex items-center gap-4 mb-10">
        <span className="h-px w-10 bg-bronze/70" />
        <span className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">
          Open source &middot; Privacy first
        </span>
      </motion.div>

      <motion.h1
        className="font-display text-[clamp(2.75rem,7.2vw,6.5rem)] leading-[0.95] tracking-[-0.03em] text-ink max-w-4xl"
        variants={FADE_DOWN_ANIMATION_VARIANTS}
      >
        Your face and posture,
        <br />
        <span className="italic text-bronze">measured on your device.</span>
      </motion.h1>

      <motion.div
        variants={FADE_DOWN_ANIMATION_VARIANTS}
        className="mt-10 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-8 md:gap-16 items-end w-full max-w-4xl"
      >
        <p className="text-ink-soft text-base md:text-lg leading-relaxed max-w-xl">
          L1FT reads facial and posture geometry locally with MediaPipe, then hands
          clean metrics to the AI agent you already use. No image uploads, no
          subscription, no lock-in.
        </p>
        <div className="flex items-center gap-3 font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">
          <ScanFace className="w-4 h-4 text-bronze" />
          <span className="tabular">19-point geometry</span>
        </div>
      </motion.div>

      <motion.div
        variants={FADE_DOWN_ANIMATION_VARIANTS}
        className="mt-12 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 w-full sm:w-auto"
      >
        <button
          onClick={() => setUploadOpen(true)}
          className="group inline-flex items-center justify-center gap-3 bg-forest text-white px-8 py-4 rounded-full font-mono text-sm uppercase tracking-[0.06em] transition-colors duration-300 hover:bg-[#254D38] active:scale-[0.98] w-full sm:w-auto"
        >
          <span>Scan Your Face</span>
          <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
        </button>
        <Link
          href="/connect"
          className="inline-flex items-center justify-center gap-3 px-6 py-4 rounded-full border border-line-strong text-ink-soft font-mono text-sm uppercase tracking-[0.06em] hover:text-ink hover:border-ink/30 transition-colors duration-300 w-full sm:w-auto"
        >
          Connect Your AI
        </Link>
        <a
          href={GITHUB}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-2 px-2 py-4 font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink transition-colors w-full sm:w-auto"
        >
          GitHub / Open Source <ArrowUpRight className="w-4 h-4" />
        </a>
      </motion.div>

      <motion.div
        variants={FADE_DOWN_ANIMATION_VARIANTS}
        className="mt-20 w-full max-w-4xl grid grid-cols-1 sm:grid-cols-3 gap-px bg-black/[0.06] border border-line"
      >
        {[
          { label: "On-device", value: "Images never leave the browser" },
          { label: "Open data", value: "JSON context, MCP-ready" },
          { label: "Free forever", value: "No tiers, no paywall" },
        ].map((item) => (
          <div key={item.label} className="bg-canvas px-5 py-5 md:px-6 md:py-6">
            <p className="font-mono text-sm uppercase tracking-[0.06em] text-bronze/90 mb-2">{item.label}</p>
            <p className="text-sm text-ink/85 tracking-wide leading-relaxed">{item.value}</p>
          </div>
        ))}
      </motion.div>
    </motion.div>
  );
}

export default memo(Hero);
