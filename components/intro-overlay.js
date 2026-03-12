"use client";

import { useState, useEffect } from "react";

export default function IntroOverlay() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 3200);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="intro-overlay fixed inset-0 z-[200] flex flex-col items-center justify-center bg-white">
      {/* Subtle gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-50/60 via-white to-violet-50/40" />

      <div className="relative z-10 flex flex-col items-center">
        {/* Logo */}
        <div className="intro-logo flex items-center gap-2 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-200">
            <span className="text-white font-display text-xl">L1</span>
          </div>
          <span className="font-display text-5xl text-slate-900">L1FT</span>
        </div>

        {/* Tagline */}
        <p className="intro-text text-sm font-medium text-slate-400 tracking-wide mb-8">
          AI-Powered Personal Evolution
        </p>

        {/* Loading dots */}
        <div className="intro-dots flex gap-1.5">
          <span className="w-2 h-2 rounded-full bg-indigo-400" />
          <span className="w-2 h-2 rounded-full bg-indigo-300" />
          <span className="w-2 h-2 rounded-full bg-indigo-200" />
        </div>
      </div>
    </div>
  );
}
