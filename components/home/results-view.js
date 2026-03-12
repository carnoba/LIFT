"use client";

import { motion } from "framer-motion";
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";
import { STAGGER_CHILDREN_VARIANTS, FADE_UP_ANIMATION_VARIANTS } from "@/lib/constants";
import { RefreshCcw, Zap, Target, TrendingUp, Share2, X as CloseIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";

const ShareCard = dynamic(() => import("./share-card"), { ssr: false });

function ScoreRadar({ data }) {
  const d = [
    { m: "Jawline", v: data.jawline?.score || 0 },
    { m: "Skin", v: data.skin?.score || 0 },
    { m: "Eyes", v: data.eyes?.score || 0 },
    { m: "Symmetry", v: data.symmetry?.score || 0 },
  ];
  return (
    <ResponsiveContainer width="100%" height={260}>
      <RadarChart cx="50%" cy="50%" outerRadius="65%" data={d}>
        <PolarGrid stroke="#e2e8f0" strokeDasharray="3 3" />
        <PolarAngleAxis
          dataKey="m"
          tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
        />
        <PolarRadiusAxis
          angle={90}
          domain={[0, 10]}
          tick={false}
          axisLine={false}
        />
        <Radar
          dataKey="v"
          stroke="#6366f1"
          fill="#6366f1"
          fillOpacity={0.15}
          strokeWidth={2}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}

function MetricCard({ label, score, feedback, icon: Icon }) {
  return (
    <motion.div
      variants={FADE_UP_ANIMATION_VARIANTS}
      className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center">
          <Icon className="w-4 h-4 text-indigo-400" />
        </div>
        <span className="text-3xl font-display text-slate-900">{score}</span>
      </div>
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
        {label}
      </p>
      {feedback && (
        <p className="text-xs text-slate-500 mt-2 leading-relaxed">{feedback}</p>
      )}
      <div className="w-full bg-slate-100 h-2 mt-4 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${(score || 0) * 10}%` }}
          transition={{ duration: 1.5, ease: "easeOut" }}
          className="h-full bg-gradient-to-r from-indigo-400 to-violet-400 rounded-full"
        />
      </div>
    </motion.div>
  );
}

export default function ResultsView({ result, image, onReset }) {
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const avgScore = result
    ? Math.round(
        ((result.jawline?.score || 0) +
          (result.skin?.score || 0) +
          (result.eyes?.score || 0) +
          (result.symmetry?.score || 0)) /
          4 * 10
      ) / 10
    : 0;

  return (
    <motion.div
      className="w-full max-w-5xl mx-auto py-8 px-6"
      initial="hidden"
      animate="show"
      variants={STAGGER_CHILDREN_VARIANTS}
    >
      {/* Action buttons */}
      <motion.div variants={FADE_UP_ANIMATION_VARIANTS} className="flex justify-center items-center gap-4 mb-10">
        <button
          onClick={onReset}
          className="flex items-center gap-2 px-6 py-3 rounded-2xl border border-slate-200 bg-white text-sm font-bold text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-all shadow-sm hover:shadow-md active:scale-95"
        >
          <RefreshCcw className="w-4 h-4" />
          New Analysis
        </button>
        <button
          onClick={() => setShareModalOpen(true)}
          className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-all shadow-xl shadow-slate-200 hover:shadow-2xl hover:-translate-y-0.5 active:scale-95"
        >
          <Share2 className="w-4 h-4" />
          Share Result
        </button>
      </motion.div>

      {/* Share Modal */}
      {shareModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
            onClick={() => setShareModalOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="relative z-10 w-full max-w-lg bg-white rounded-[48px] p-10 shadow-2xl overflow-hidden"
          >
            <button 
              onClick={() => setShareModalOpen(false)}
              className="absolute top-8 right-8 w-10 h-10 bg-slate-50 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors"
            >
              <CloseIcon className="w-5 h-5 text-slate-400" />
            </button>
            <div className="flex flex-col items-center">
              <h2 className="text-2xl font-display text-slate-900 mb-2">Share Your Result</h2>
              <p className="text-sm text-slate-500 mb-10 font-medium">Download your personalized evolution card</p>
              
              <ShareCard result={result} image={image} />
            </div>
          </motion.div>
        </div>
      )}

      <div className="flex flex-col items-center gap-10 w-full max-w-2xl mx-auto">
        {/* Top Section: Photo & Aesthetic Profile */}
        <div className="w-full space-y-6">
          <motion.div
            variants={FADE_UP_ANIMATION_VARIANTS}
            className="relative rounded-[40px] overflow-hidden border border-slate-100 shadow-2xl bg-white"
          >
            <img
              src={image}
              alt="Your photo"
              className="w-full aspect-[4/5] object-cover"
            />
          </motion.div>

          {/* Aesthetic Match Badge */}
          <motion.div
            variants={FADE_UP_ANIMATION_VARIANTS}
            className="bg-indigo-600 p-8 rounded-[32px] text-center shadow-xl shadow-indigo-200/50"
          >
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-200">
              Aesthetic Match
            </span>
            <p className="font-display text-3xl text-white mt-2 leading-tight font-black italic">
              {result.aesthetic_match || "—"}
            </p>
          </motion.div>
        </div>

        {/* Results Section */}
        <div className="w-full space-y-10">
          {/* Overall Score Card */}
          <motion.div
            variants={FADE_UP_ANIMATION_VARIANTS}
            className="bg-white p-10 rounded-[40px] border border-slate-100 shadow-xl text-center relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 rounded-full blur-3xl -mr-16 -mt-16 opacity-50" />
            
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">
              Overall Evolution Score
            </span>
            <p className="text-8xl font-display text-slate-900 leading-none my-6 font-black italic tracking-tighter">
              {avgScore}
              <span className="text-xl font-normal text-slate-200 not-italic ml-2">/10</span>
            </p>
            <p className="text-base font-bold text-indigo-500 uppercase tracking-widest">
              {result.overall_aura || "—"}
            </p>
            <div className="mt-8">
              <ScoreRadar data={result} />
            </div>
          </motion.div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 gap-4">
            <MetricCard label="Jawline" score={result.jawline?.score} feedback={result.jawline?.feedback} icon={Target} />
            <MetricCard label="Skin" score={result.skin?.score} feedback={result.skin?.feedback} icon={Sparkle} />
            <MetricCard label="Eye Area" score={result.eyes?.score} feedback={result.eyes?.feedback} icon={Zap} />
            <MetricCard label="Symmetry" score={result.symmetry?.score} feedback={result.symmetry?.feedback} icon={TrendingUp} />
          </div>

          {/* 30-Day Protocol */}
          <motion.div
            variants={FADE_UP_ANIMATION_VARIANTS}
            className="bg-slate-900 text-white p-10 rounded-[40px] shadow-2xl relative overflow-hidden border border-white/5"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-[100px]" />
            <h3 className="text-xl font-display mb-10 flex items-center gap-3 relative z-10 font-black italic uppercase tracking-tight">
              <div className="w-2 h-6 bg-[#ccff00] rounded-full" />
              30-Day Evolution Plan
            </h3>
            <div className="space-y-6 relative z-10">
              {result.one_month_plan?.map((p, i) => {
                const parts = p.split(": ");
                const title = parts[0] || p;
                const desc = parts.slice(1).join(": ") || "";
                return (
                  <div
                    key={i}
                    className="flex gap-5 items-start p-6 rounded-[24px] bg-white/5 border border-white/5 hover:bg-white/10 transition-all group"
                  >
                    <span className="text-[10px] font-black py-2 px-3 rounded-xl bg-[#ccff00] text-black uppercase shrink-0 italic">
                      W{i + 1}
                    </span>
                    <div className="space-y-2">
                      <p className="text-md font-bold text-white group-hover:text-[#ccff00] transition-colors uppercase tracking-tight">{title}</p>
                      {desc && (
                        <div className="text-sm text-slate-400 leading-relaxed font-medium space-y-1 pr-4">
                          {desc.split('\n').map((line, li) => (
                            <p key={li} className="flex items-start gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-white/20 mt-1.5 shrink-0" />
                              {line.trim()}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>

          {/* Actionable Hacks */}
          <motion.div
            variants={FADE_UP_ANIMATION_VARIANTS}
            className="bg-white p-10 rounded-[40px] border border-slate-100 shadow-xl"
          >
            <h3 className="font-display text-xl mb-8 text-slate-900 font-bold uppercase tracking-tight italic">
              Actionable Insights
            </h3>
            <div className="space-y-4">
              {result.top_hacks?.map((h, i) => (
                <div
                  key={i}
                  className="flex items-center gap-4 p-5 rounded-[24px] bg-slate-50 border border-slate-100 hover:border-indigo-200 transition-all hover:translate-x-1"
                >
                  <span className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center text-xs font-black shrink-0 italic">
                    {i + 1}
                  </span>
                  <p className="text-sm text-slate-600 font-bold leading-relaxed">
                    {h}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

// Small sparkle icon component
function Sparkle(props) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5z" />
    </svg>
  );
}
