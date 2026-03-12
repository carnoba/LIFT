"use client";

import { motion } from "framer-motion";
import { STAGGER_CHILDREN_VARIANTS, FADE_UP_ANIMATION_VARIANTS } from "@/lib/constants";
import { Target, Zap, TrendingUp, Sparkles, Download, Share2 } from "lucide-react";
import { useRef, useState } from "react";
import { toJpeg } from "html-to-image";
import download from "downloadjs";

export default function ShareCard({ result, image }) {
  const cardRef = useRef(null);
  const [loading, setLoading] = useState(false);

  const avgScore = result
    ? Math.round(
        ((result.jawline?.score || 0) +
          (result.skin?.score || 0) +
          (result.eyes?.score || 0) +
          (result.symmetry?.score || 0)) /
          4 * 10
      ) / 10
    : 0;

  const handleDownload = async () => {
    if (!cardRef.current) return;
    setLoading(true);
    try {
      const dataUrl = await toJpeg(cardRef.current, { quality: 0.95, pixelRatio: 2 });
      download(dataUrl, `l1ft-analysis-${Date.now()}.jpg`);
    } catch (err) {
      console.error("Oops, something went wrong!", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-6">
      {/* Target for html-to-image (Styled Card) */}
      <div 
        ref={cardRef}
        className="w-[400px] bg-slate-900 rounded-[40px] p-8 relative overflow-hidden text-white shadow-2xl border border-white/10"
      >
        {/* Background glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/20 rounded-full blur-[80px]" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-violet-500/10 rounded-full blur-[80px]" />

        {/* Header */}
        <div className="flex items-center justify-between mb-8 relative z-10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <span className="text-white font-display text-[10px] font-black italic">L1</span>
            </div>
            <span className="font-display text-xl tracking-tighter font-black italic">L1FT</span>
          </div>
          <div className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Evolution Report
          </div>
        </div>

        {/* Main Content */}
        <div className="flex gap-6 mb-8 relative z-10">
          {/* User Image */}
          <div className="w-32 h-40 rounded-2xl overflow-hidden border-2 border-indigo-500/30 shadow-2xl shrink-0">
            <img src={image} className="w-full h-full object-cover" alt="User" />
          </div>

          {/* Core Stats */}
          <div className="flex-1 flex flex-col justify-center">
            <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Overall Score</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-6xl font-display font-black leading-none">{avgScore}</span>
              <span className="text-xl text-white/30 font-display">/10</span>
            </div>
            <p className="text-sm font-semibold text-white/80 mt-2 italic">{result.overall_aura}</p>
          </div>
        </div>

        {/* Metric Pills */}
        <div className="grid grid-cols-2 gap-3 mb-8 relative z-10">
          {[
            { label: "Jaw", v: result.jawline?.score, color: "bg-indigo-500/20 text-indigo-300" },
            { label: "Sym", v: result.symmetry?.score, color: "bg-violet-500/20 text-violet-300" },
            { label: "Eye", v: result.eyes?.score, color: "bg-blue-500/20 text-blue-300" },
            { label: "Skin", v: result.skin?.score, color: "bg-purple-500/20 text-purple-300" },
          ].map((m) => (
            <div key={m.label} className={`flex items-center justify-between px-4 py-2.5 rounded-2xl ${m.color} border border-white/5`}>
              <span className="text-[10px] font-black uppercase tracking-tighter">{m.label}</span>
              <span className="font-display font-black text-white">{m.v}</span>
            </div>
          ))}
        </div>

        {/* Bottom Badge */}
        <div className="bg-[#ccff00] h-12 rounded-2xl flex items-center justify-center relative z-10 shadow-lg shadow-[#ccff00]/20">
          <span className="text-black font-display font-black text-base uppercase italic tracking-tight flex items-center gap-2">
            <Sparkles className="w-4 h-4" fill="black" />
            {result.aesthetic_match}
          </span>
        </div>

        {/* Footer info */}
        <div className="mt-6 text-center">
          <p className="text-[9px] font-bold text-white/20 uppercase tracking-[0.3em]">
            Unlock your peak potential at L1FT.APP
          </p>
        </div>
      </div>

      {/* Control Buttons */}
      <div className="flex gap-4">
        <button
          onClick={handleDownload}
          disabled={loading}
          className="flex items-center gap-2 px-8 py-4 bg-white border border-slate-200 text-slate-900 rounded-2xl font-bold text-sm shadow-xl shadow-slate-200 hover:bg-slate-50 transition-all hover:-translate-y-1 active:scale-[0.98] disabled:opacity-50"
        >
          {loading ? (
            <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          Download Card
        </button>
      </div>
    </div>
  );
}
