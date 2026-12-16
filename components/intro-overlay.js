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
    <div className="intro-overlay fixed inset-0 z-[200] flex flex-col items-center justify-center bg-canvas">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_40%,rgba(140,90,43,0.06),transparent_70%)]" />
      <div className="relative z-10 flex flex-col items-center">
        <div className="intro-logo flex items-baseline gap-3 mb-6">
          <span className="font-display text-6xl md:text-7xl text-ink tracking-[-0.02em]">L1FT</span>
        </div>
        <div className="intro-text flex items-center gap-4">
          <span className="h-px w-8 bg-bronze/60" />
          <p className="font-mono text-sm uppercase tracking-[0.12em] text-ink-soft">
            Facial analysis, measured
          </p>
          <span className="h-px w-8 bg-bronze/60" />
        </div>
        <div className="intro-dots flex gap-2 mt-10">
          <span className="w-1.5 h-1.5 rounded-full bg-bronze/70" />
          <span className="w-1.5 h-1.5 rounded-full bg-bronze/40" />
          <span className="w-1.5 h-1.5 rounded-full bg-bronze/20" />
        </div>
      </div>
    </div>
  );
}
