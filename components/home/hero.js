"use client";

import { motion } from "framer-motion";
import { FADE_DOWN_ANIMATION_VARIANTS } from "@/lib/constants";
import { useUIStore, useSessionStore } from "@/lib/store";
import { auth, googleProvider, setPersistence, browserLocalPersistence } from "@/lib/firebase";
import { signInWithPopup } from "firebase/auth";
import { Upload, Sparkles, ArrowRight, Calendar, Loader2 } from "lucide-react";
import { useState } from "react";

export default function Hero() {
  const setUploadOpen = useUIStore((s) => s.setUploadModalOpen);
  const { user } = useSessionStore();

  const [redirecting, setRedirecting] = useState(false);

  const setAuthModalOpen = useUIStore((s) => s.setAuthModalOpen);

  const handleCTA = () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setUploadOpen(true);
  };

  return (
    <motion.div
      className="z-10 max-w-3xl px-6 xl:px-0 text-center flex flex-col items-center"
      initial="hidden"
      whileInView="show"
      animate="show"
      viewport={{ once: true }}
      variants={{
        hidden: {},
        show: {
          transition: {
            staggerChildren: 0.15,
            delayChildren: 2.5,
          },
        },
      }}
    >
      {/* Badge */}
      <motion.div
        variants={FADE_DOWN_ANIMATION_VARIANTS}
        className="mb-6 inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-indigo-100 bg-indigo-50/50 text-indigo-500 text-xs font-semibold tracking-wide"
      >
        <Sparkles className="w-3.5 h-3.5" />
        AI-Powered Evolution System
      </motion.div>

      {/* Headline */}
      <motion.h1
        className="font-display text-5xl md:text-7xl lg:text-8xl text-slate-900 tracking-[-0.03em] leading-[1.05]"
        variants={FADE_DOWN_ANIMATION_VARIANTS}
      >
        Unlock Your
        <br />
        <span className="bg-gradient-to-r from-indigo-500 via-violet-500 to-purple-500 bg-clip-text text-transparent">
          Peak Potential
        </span>
      </motion.h1>

      {/* Subtitle */}
      <motion.p
        className="mt-6 text-slate-500 text-base md:text-lg max-w-lg font-medium leading-relaxed"
        variants={FADE_DOWN_ANIMATION_VARIANTS}
      >
        Upload a photo to analyze your facial structure, get personalized insights, and receive your 30-day evolutionary roadmap.
      </motion.p>

      {/* CTA */}
      <motion.div variants={FADE_DOWN_ANIMATION_VARIANTS} className="mt-10 flex flex-col items-center gap-4">
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-center">
          <button
            onClick={handleCTA}
            disabled={redirecting}
            className="group relative flex items-center gap-3 bg-gradient-to-r from-indigo-500 to-violet-600 text-white px-8 py-4 rounded-2xl font-semibold text-sm transition-all hover:shadow-2xl hover:shadow-indigo-200/50 hover:scale-[1.02] active:scale-[0.98] overflow-hidden disabled:opacity-70"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 to-violet-700 opacity-0 group-hover:opacity-100 transition-opacity" />
            <Upload className="w-4 h-4 relative z-10" />
            <span className="relative z-10">Start Your Analysis</span>
            <ArrowRight className="w-4 h-4 relative z-10 group-hover:translate-x-0.5 transition-transform" />
          </button>

          {user && (
            <button
              onClick={() => useUIStore.getState().setGalleryOpen(true)}
              className="group flex items-center gap-2 px-8 py-4 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:border-slate-300 transition-all active:scale-[0.98]"
            >
              <Calendar className="w-4 h-4 text-indigo-500" />
              My Gallery
            </button>
          )}
        </div>

        <p className="text-xs font-medium text-slate-300 tracking-wide">
          Free · Professional Local Analysis
        </p>
      </motion.div>

      {/* Feature pills */}
      <motion.div
        variants={FADE_DOWN_ANIMATION_VARIANTS}
        className="mt-16 flex flex-wrap justify-center gap-3"
      >
        {["Facial Analysis", "Evolution Roadmap", "Actionable Insights", "AI-Powered"].map((f) => (
          <span
            key={f}
            className="px-4 py-2 rounded-full bg-white border border-slate-100 text-xs font-medium text-slate-500 shadow-sm"
          >
            {f}
          </span>
        ))}
      </motion.div>
    </motion.div>
  );
}
