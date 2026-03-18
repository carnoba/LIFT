"use client";

import { motion, AnimatePresence } from "framer-motion";
import { STAGGER_CHILDREN_VARIANTS, FADE_UP_ANIMATION_VARIANTS } from "@/lib/constants";
import { 
  RefreshCcw, 
  Share2, 
  X as CloseIcon, 
  Activity,
  Bot,
  Shield,
  Zap,
  ChevronRight,
  ArrowLeft
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, useEffect } from "react";

const ShareCard = dynamic(() => import("./share-card"), { ssr: false });

function BalanceMeter({ label, status, value = 75, color = "from-indigo-500 to-violet-500" }) {
  return (
    <motion.div
      variants={FADE_UP_ANIMATION_VARIANTS}
      className="bg-white/5 backdrop-blur-sm p-4 md:p-6 rounded-2xl md:rounded-3xl border border-white/10 relative overflow-hidden group hover:bg-white/[0.08] transition-all w-full"
    >
      <div className="flex items-center justify-between mb-3 md:mb-4">
        <span className="text-[9px] md:text-[10px] font-black uppercase tracking-[0.2em] text-white/40">{label}</span>
        <span className="text-[10px] md:text-xs font-bold text-white px-2.5 py-1 bg-white/10 rounded-full border border-white/10">
          {status}
        </span>
      </div>
      <div className="h-1.5 md:h-2 w-full bg-white/5 rounded-full overflow-hidden relative">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 2, ease: "circOut" }}
          className={`h-full bg-gradient-to-r ${color} rounded-full`}
        />
      </div>
    </motion.div>
  );
}

function LandmarkGlow({ image, result, isSticky = false }) {
  const landmarks = result.rawLandmarks || [];
  return (
    <div className={`relative overflow-hidden border border-white/10 shadow-3xl bg-black group ${isSticky ? 'rounded-2xl shadow-indigo-500/20' : 'rounded-[32px] md:rounded-[40px]'}`}>
       <img src={image} alt="Analysis Target" className={`w-full object-cover opacity-60 mix-blend-luminosity transition-all group-hover:opacity-40 ${isSticky ? 'aspect-square max-h-24' : 'aspect-[4/5]'}`} />
       {landmarks.length > 0 && !isSticky && (
         <svg viewBox="0 0 1 1" className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_0_8px_#6366f155]">
            <path d={`M ${landmarks[10].x} ${landmarks[10].y} L ${landmarks[152].x} ${landmarks[152].y} M ${landmarks[234].x} ${landmarks[234].y} L ${landmarks[454].x} ${landmarks[454].y}`} stroke="#818CF8" strokeWidth="0.0015" fill="none" className="opacity-30" />
            {landmarks.slice(0, 50).map((l, i) => (
               i % 5 === 0 && <circle key={i} cx={l.x} cy={l.y} r="0.0015" fill="#818CF8" className="opacity-40 animate-pulse" />
            ))}
         </svg>
       )}
       {!isSticky && (
         <div className="absolute top-4 left-4 md:top-6 md:left-6 px-3 py-1.5 md:px-4 md:py-1.5 bg-white/10 backdrop-blur-md rounded-full border border-white/20 flex items-center gap-1.5 md:gap-2">
            <Activity className="w-3 h-3 md:w-3.5 md:h-3.5 text-indigo-400" />
            <span className="text-[8px] md:text-[10px] font-black text-white italic tracking-[0.2em] uppercase leading-none mt-[1px]">Biometric Scan</span>
         </div>
       )}
    </div>
  );
}

export default function ResultsView({ result, image, onReset }) {
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [showStickyPreview, setShowStickyPreview] = useState(false);
  
  const metrics = result.metrics || {
    symmetry_balance: "Optimal",
    feature_definition: "Sharp",
    overall_harmony: "Balanced"
  };

  useEffect(() => {
    const handleScroll = () => {
      // Show sticky preview only on mobile when scrolled past the main image
      if (window.innerWidth < 1024) {
        setShowStickyPreview(window.scrollY > 400);
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <motion.div
      className="w-full max-w-6xl mx-auto py-8 md:py-12 px-4 md:px-6 bg-[#020617] min-h-screen text-white rounded-[40px] md:rounded-[56px] border border-white/5 shadow-inner relative"
      initial="hidden"
      animate="show"
      variants={STAGGER_CHILDREN_VARIANTS}
    >
      {/* ===== STICKY MOBILE PREVIEW ===== */}
      <AnimatePresence>
        {showStickyPreview && (
          <motion.div 
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="fixed top-4 right-4 z-50 lg:hidden w-24 border border-white/20 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-xl bg-black/50"
          >
            <LandmarkGlow image={image} result={result} isSticky={true} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Action Header with BACK button */}
      <motion.div variants={FADE_UP_ANIMATION_VARIANTS} className="flex flex-col-reverse sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 md:mb-16 px-2 md:px-4">
        <button onClick={onReset} className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-6 py-3.5 md:py-3 bg-white/5 border border-white/10 text-[10px] font-black hover:bg-white/10 transition-all rounded-xl uppercase italic tracking-widest text-white/60 active:scale-95 touch-manipulation">
          <ArrowLeft className="w-3 h-3" /> Back
        </button>
        <div className="flex items-center gap-2 md:gap-3 w-full sm:w-auto">
          <button onClick={onReset} className="flex-1 sm:flex-none flex items-center justify-center gap-2 md:gap-2.5 px-4 md:px-5 py-3.5 md:py-3 bg-white/5 border border-white/10 text-[9px] md:text-[10px] font-black hover:bg-white/10 transition-all rounded-xl uppercase italic tracking-widest text-white/40 active:scale-95 touch-manipulation">
            <RefreshCcw className="w-3 h-3" /> <span className="hidden sm:inline">New Scan</span>
          </button>
          <button onClick={() => setShareModalOpen(true)} className="flex-1 sm:flex-none flex items-center justify-center gap-2 md:gap-2.5 px-6 py-3.5 md:py-3 bg-[#ccff00] text-black text-[9px] md:text-[10px] font-black hover:bg-[#b8e600] transition-all rounded-xl uppercase italic tracking-widest shadow-lg shadow-[#ccff00]/20 active:scale-95 touch-manipulation">
            <Share2 className="w-3 h-3" /> Share
          </button>
        </div>
      </motion.div>

      {/* Share Modal */}
      <AnimatePresence>
        {shareModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-950/95 backdrop-blur-xl" onClick={() => setShareModalOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="relative z-[210] w-full max-w-md bg-white rounded-[40px] md:rounded-[48px] p-6 md:p-8">
              <button onClick={() => setShareModalOpen(false)} className="absolute top-6 right-6 md:top-8 md:right-8 w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-900 transition-colors touch-manipulation">
                <CloseIcon className="w-5 h-5" />
              </button>
              <div className="flex flex-col items-center">
                <h2 className="text-xl md:text-2xl font-black text-slate-900 mb-6 md:mb-8 italic uppercase tracking-tighter">Evolution Card</h2>
                <ShareCard result={result} image={image} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-16 items-start">
        {/* Left: Biometric Analysis */}
        <div className="col-span-1 lg:col-span-5 space-y-6 md:space-y-10 w-full">
           <motion.div variants={FADE_UP_ANIMATION_VARIANTS} className="w-full">
              <LandmarkGlow image={image} result={result} />
           </motion.div>
           <div className="space-y-3 md:space-y-4 w-full">
              <BalanceMeter label="Symmetry Balance" status={metrics.symmetry_balance} value={metrics.symmetry_balance === "Elite" ? 95 : 75} color="from-indigo-500 to-indigo-600" />
              <BalanceMeter label="Feature Definition" status={metrics.feature_definition} value={metrics.feature_definition === "Sharp" ? 92 : 65} color="from-violet-500 to-violet-600" />
              <BalanceMeter label="Overall Harmony" status={metrics.overall_harmony} value={metrics.overall_harmony === "Balanced" ? 88 : 72} color="from-purple-500 to-purple-600" />
           </div>
        </div>

        {/* Right: Evolution Report & Coach CTA */}
        <div className="col-span-1 lg:col-span-7 space-y-8 md:space-y-10 pt-2 lg:pt-0 w-full">
            {/* Analysis Summary */}
            <motion.div variants={FADE_UP_ANIMATION_VARIANTS} className="p-6 sm:p-8 md:p-10 rounded-[32px] md:rounded-[48px] border border-white/5 bg-white/[0.01] backdrop-blur-3xl relative overflow-hidden group w-full">
               <div className="absolute top-0 right-0 w-24 h-24 md:w-32 md:h-32 bg-indigo-500/5 rounded-full blur-3xl" />
               <span className="text-[9px] md:text-[10px] font-black text-indigo-500 uppercase tracking-[0.5em] mb-4 md:mb-6 block italic">Scan Verified</span>
               <h2 className="text-[clamp(1.75rem,5vw,3rem)] md:text-5xl lg:text-6xl font-black italic text-white uppercase tracking-tighter mb-2 md:mb-4 leading-[0.85]">
                  Aesthetic Level:
               </h2>
               <h2 className="text-[clamp(2rem,6vw,3.75rem)] md:text-5xl lg:text-6xl font-black italic text-[#ccff00] uppercase tracking-tighter mb-6 md:mb-8 leading-[0.85] break-words">
                  {result.aesthetic_profile?.archetype || "Rising Star"}.
               </h2>
               <div className="h-px w-full bg-gradient-to-r from-white/10 to-transparent mb-6 md:mb-8" />
               <p className="text-base md:text-lg font-medium text-white/50 leading-relaxed italic mb-8 md:mb-10">
                  "{result.coach_notes || "Biometric data indexed. Facial symmetry and jawline definition profiles are ready for optimization."}"
               </p>

               <div className="flex flex-wrap gap-2 md:gap-3 mb-10 md:mb-12">
                  {result.aesthetic_profile?.strengths?.map((s, i) => (
                    <div key={i} className="px-3 md:px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-[9px] md:text-[10px] font-black text-emerald-400 uppercase tracking-widest italic flex items-center gap-1.5 md:gap-2 whitespace-normal break-words">
                       <span className="w-1 h-1 md:w-1.5 md:h-1.5 bg-emerald-500 rounded-full animate-pulse shrink-0" />
                       <span className="leading-tight">{s}</span>
                    </div>
                  ))}
                  {result.aesthetic_profile?.growth_areas?.map((g, i) => (
                    <div key={i} className="px-3 md:px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-[9px] md:text-[10px] font-black text-indigo-400 uppercase tracking-widest italic flex items-center gap-1.5 md:gap-2 whitespace-normal break-words">
                       <span className="w-1 h-1 md:w-1.5 md:h-1.5 bg-indigo-500 rounded-full shrink-0" />
                       <span className="leading-tight">{g}</span>
                    </div>
                  ))}
               </div>
               <div className="flex flex-wrap items-center gap-4 md:gap-6 opacity-40">
                  <div className="flex items-center gap-1.5 md:gap-2">
                     <Shield className="w-3 h-3 text-indigo-400" />
                     <span className="text-[8px] font-black uppercase tracking-widest">Secure Data</span>
                  </div>
                  <div className="flex items-center gap-1.5 md:gap-2">
                     <Zap className="w-3 h-3 text-[#ccff00]" />
                     <span className="text-[8px] font-black uppercase tracking-widest">Neural Indexed</span>
                  </div>
               </div>
            </motion.div>

            {/* CONSULT COACH CTA — MOBILE OPTIMIZED */}
            <motion.div variants={FADE_UP_ANIMATION_VARIANTS}>
               <Link href="/coach" className="group relative flex flex-col items-center gap-6 md:gap-10 p-8 md:p-12 rounded-[32px] md:rounded-[56px] bg-slate-900/80 backdrop-blur-2xl border border-indigo-500/20 shadow-[0_30px_80px_-20px_rgba(79,70,229,0.3)] md:shadow-[0_50px_120px_-30px_rgba(79,70,229,0.4)] hover:-translate-y-2 transition-all duration-500 overflow-hidden w-full touch-manipulation">
                  {/* Glow effects */}
                  <div className="absolute top-0 left-0 w-32 h-32 md:w-48 md:h-48 bg-indigo-500/10 rounded-full blur-[60px] md:blur-[80px] -ml-16 -mt-16 md:-ml-24 md:-mt-24 group-hover:bg-indigo-500/20 transition-all duration-700" />
                  <div className="absolute bottom-0 right-0 w-32 h-32 md:w-48 md:h-48 bg-[#ccff00]/5 rounded-full blur-[60px] md:blur-[80px] -mr-16 -mb-16 md:-mr-24 md:-mb-24 group-hover:bg-[#ccff00]/15 transition-all duration-700" />

                  <div className="relative z-10 w-16 h-16 md:w-24 md:h-24 bg-white/5 backdrop-blur-md rounded-[24px] md:rounded-[36px] border border-white/10 flex items-center justify-center text-[#ccff00] shadow-2xl group-hover:rotate-12 transition-transform duration-500">
                     <Bot className="w-8 h-8 md:w-12 md:h-12" />
                  </div>
                  <div className="relative z-10 text-center space-y-2 md:space-y-3">
                     <h3 className="text-2xl md:text-4xl font-black italic uppercase tracking-tighter text-white leading-none">Consult Your Coach</h3>
                     <p className="text-white/40 text-[9px] md:text-[11px] font-black uppercase tracking-widest italic">Get your personalized evolution plan</p>
                  </div>
                  <div className="relative z-10 px-8 md:px-12 py-4 md:py-5 w-full sm:w-auto text-center bg-[#ccff00] text-black rounded-2xl md:rounded-2xl text-[11px] font-black uppercase tracking-[0.5em] italic group-hover:shadow-lg group-hover:shadow-[#ccff00]/30 transition-all">
                     Start Session
                  </div>
                  
                  <div className="absolute bottom-4 right-4 md:bottom-4 md:right-8 opacity-10 group-hover:opacity-60 transition-opacity hidden md:block">
                     <ChevronRight className="w-6 h-6 md:w-8 md:h-8 text-[#ccff00]" />
                  </div>
               </Link>
            </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
