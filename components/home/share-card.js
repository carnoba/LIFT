"use client";

import { motion } from "framer-motion";
import { STAGGER_CHILDREN_VARIANTS, FADE_UP_ANIMATION_VARIANTS } from "@/lib/constants";
import { Target, Zap, TrendingUp, Sparkles, Download, ShieldCheck, Activity } from "lucide-react";
import { useRef, useState } from "react";
import { toJpeg } from "html-to-image";
import download from "downloadjs";

export default function ShareCard({ result, image }) {
  const cardRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const profile = result.aesthetic_profile || { archetype: "High Potential Maverick", strengths: [] };
  const metrics = result.metrics || {
      symmetry_balance: "Optimal",
      feature_definition: "Sharp"
  };

  const handleDownload = async () => {
    if (!cardRef.current) return;
    setLoading(true);
    try {
      const dataUrl = await toJpeg(cardRef.current, { 
        quality: 0.95, 
        pixelRatio: 2,
        backgroundColor: '#0f172a'
      });
      download(dataUrl, `l1ft-evolution-${Date.now()}.jpg`);
    } catch (err) {
      console.error("Oops, something went wrong!", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-8">
      {/* Target for html-to-image (Styled Card) */}
      <div 
        ref={cardRef}
        className="w-[320px] bg-slate-950 rounded-[48px] p-8 relative overflow-hidden text-white shadow-3xl border border-white/5"
      >
        {/* Animated grid background */}
        <div className="absolute inset-0 opacity-10 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
        
        {/* Background glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/30 rounded-full blur-[100px] -mr-32 -mt-32" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-violet-600/20 rounded-full blur-[100px] -ml-32 -mb-32" />

        {/* Header */}
        <div className="flex items-center justify-between mb-10 relative z-10">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-2xl shadow-indigo-500/20 border border-white/10">
              <span className="text-white font-display text-xs font-black italic">L1</span>
            </div>
            <span className="font-display text-2xl tracking-tighter font-black italic">L1FT</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[9px] font-black uppercase tracking-[0.2em] text-[#ccff00] italic">
            <Activity className="w-3 h-3" /> Live Analysis
          </div>
        </div>

        {/* User Visual */}
        <div className="relative mb-8 z-10">
           <div className="w-full aspect-[4/5] rounded-[40px] overflow-hidden border-2 border-white/5 shadow-2xl relative group">
              <img src={image} className="w-full h-full object-cover mix-blend-luminosity opacity-70 scale-105" alt="User" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
           </div>
           
           {/* Archetype Overlay Badge */}
           <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-[85%] bg-white/10 backdrop-blur-xl border border-white/20 p-3 rounded-2xl shadow-2xl">
              <span className="text-[7px] font-black text-white/40 uppercase tracking-[0.3em] block text-center mb-0.5">Detected Profile</span>
              <p className="text-[11px] font-black text-white text-center italic uppercase tracking-tight">{profile.archetype}</p>
           </div>
        </div>

        {/* Evolution Stats (No numbers) */}
        <div className="space-y-3 mb-10 relative z-10">
           {[
             { label: "Symmetry", status: metrics.symmetry_balance, color: "bg-indigo-500" },
             { label: "Definition", status: metrics.feature_definition, color: "bg-violet-500" },
             { label: "Overall Aura", status: "Verified Peak", color: "bg-purple-500" },
           ].map((m) => (
             <div key={m.label} className="bg-white/5 border border-white/5 rounded-2xl p-4 flex items-center justify-between">
                <span className="text-[9px] font-black uppercase text-white/40 tracking-widest italic">{m.label}</span>
                <span className="text-xs font-black text-white italic uppercase">{m.status}</span>
             </div>
           ))}
        </div>

        {/* Watermark Section */}
        <div className="flex items-center justify-between mt-auto pt-6 border-t border-white/5 relative z-10">
           <div className="flex items-center gap-2 opacity-40">
              <ShieldCheck className="w-4 h-4 text-[#ccff00]" />
              <span className="text-[8px] font-black uppercase tracking-widest">Verified by L1FT AI</span>
           </div>
           <span className="text-[8px] font-black uppercase text-white/20 tracking-[0.3em]">2026 EDITION</span>
        </div>
      </div>

      {/* Control Buttons */}
      <button
        onClick={handleDownload}
        disabled={loading}
        className="group relative flex items-center gap-3 bg-[#ccff00] text-black px-10 py-4 rounded-[20px] font-black text-xs transition-all hover:shadow-2xl hover:shadow-[#ccff00]/40 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 uppercase italic tracking-widest overflow-hidden"
      >
        <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity" />
        {loading ? (
          <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin" />
        ) : (
          <Download className="w-5 h-5" />
        )}
        Download Result
      </button>
    </div>
  );
}
