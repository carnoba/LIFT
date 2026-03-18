"use client";

import { motion } from "framer-motion";
import { STAGGER_CHILDREN_VARIANTS, FADE_UP_ANIMATION_VARIANTS } from "@/lib/constants";
import { ChevronLeft, Calendar, Info, Trash2, Award, Zap, Trophy, Lock } from "lucide-react";
import { useState, useEffect } from "react";
import { collection, onSnapshot, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useSessionStore } from "@/lib/store";
import { BADGE_LEVELS } from "@/lib/gamification-logic";

export default function GalleryView({ scans, onBack, onSelectScan, onDeleteScan }) {
  const { user } = useSessionStore();
    // Achievements have been removed from the gallery view




  if (!scans || scans.length === 0) {
    return (
      <div className="w-full max-w-6xl mx-auto py-12 px-6">
        <div className="flex items-center justify-between mb-12">
          <div>
            <h1 className="text-4xl font-display text-slate-900 tracking-tight">Evolution Gallery</h1>
          </div>
          <button onClick={onBack} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600">
            <ChevronLeft className="w-4 h-4" /> Back Guide
          </button>
        </div>
        

        <motion.div
          initial="hidden" animate="show" variants={STAGGER_CHILDREN_VARIANTS}
          className="flex flex-col items-center justify-center min-h-[30vh] text-center"
        >
          <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
            <Calendar className="w-10 h-10 text-slate-200" />
          </div>
          <h2 className="text-2xl font-display text-slate-800">No Scans Found</h2>
          <p className="text-slate-500 mt-2 max-w-sm">Start your first scan to track your glow-up progress.</p>
        </motion.div>
      </div>
    );
  }

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={STAGGER_CHILDREN_VARIANTS}
      className="w-full max-w-6xl mx-auto py-12 px-6"
    >
      <div className="flex items-center justify-between mb-12">
        <div>
          <h1 className="text-4xl font-display text-slate-900 tracking-tight">Evolution Gallery</h1>
          <p className="text-slate-500 mt-2 font-medium">Track your progress and stay consistent with your routine.</p>
        </div>
        <button
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-all shadow-sm"
        >
          <ChevronLeft className="w-4 h-4" />
          Back
        </button>
      </div>


      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {scans.map((scan, index) => (
          <motion.div
            key={scan.id || index}
            variants={FADE_UP_ANIMATION_VARIANTS}
            className="group relative bg-white rounded-[32px] overflow-hidden border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
          >
            {/* Image Container */}
            <div className="aspect-square overflow-hidden relative">
              <img
                src={scan.image}
                alt="Scan thumbnail"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-6">
                <div className="flex gap-2">
                  <button
                    onClick={() => onSelectScan(scan)}
                    className="flex-1 py-3 bg-white text-black font-bold rounded-xl text-xs uppercase tracking-widest hover:bg-indigo-500 hover:text-white transition-colors"
                  >
                    View Details
                  </button>
                  <button
                     onClick={(e) => {
                       e.stopPropagation();
                       onDeleteScan(scan);
                     }}
                     className="w-12 h-12 bg-white/10 backdrop-blur-md rounded-xl flex items-center justify-center text-white hover:bg-red-500 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              
              {/* Date Badge */}
              <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/20 shadow-sm">
                <span className="text-[10px] font-bold text-slate-900 flex items-center gap-1.5">
                  <Calendar className="w-3 h-3 text-indigo-500" />
                  {scan.timestamp?.toDate ? scan.timestamp.toDate().toLocaleDateString() : new Date(scan.timestamp).toLocaleDateString()}
                </span>
              </div>

              {/* Score Overlay */}
              <div className="absolute top-4 right-4 w-12 h-12 bg-[#ccff00] rounded-full flex items-center justify-center shadow-lg transform group-hover:scale-110 transition-transform">
                <span className="text-black font-display font-black text-sm">
                  {(() => {
                    const ana = scan.analysis || {};
                    const j = ana.jawline?.score || 7.0;
                    const s = ana.symmetry?.score || 7.0;
                    const e = ana.eyes?.score || 7.0;
                    const sk = ana.skin?.score || 7.0;
                    return Math.round(((j + s + e + sk) / 4) * 10) / 10;
                  })()}
                </span>
              </div>
            </div>

            {/* Content info */}
            <div className="p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-lg text-slate-900">{scan.analysis?.aesthetic_match || "Unknown Scan"}</h3>
                <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider bg-indigo-50 px-2 py-1 rounded-md">
                   {scan.analysis?.overall_aura || "Analyzing"}
                </span>
              </div>
              <p className="text-xs text-slate-500 line-clamp-1 flex items-center gap-1.5">
                <Info className="w-3 h-3 text-slate-300" />
                {scan.analysis?.top_hacks?.[0] || "No insights yet."}
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
