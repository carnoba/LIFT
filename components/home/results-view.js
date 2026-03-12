"use client";

import { motion } from "framer-motion";
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";
import { STAGGER_CHILDREN_VARIANTS, FADE_UP_ANIMATION_VARIANTS } from "@/lib/constants";
import { RefreshCcw, Zap, Target, TrendingUp } from "lucide-react";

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
  const avgScore = result
    ? Math.round(
        ((result.jawline?.score || 0) +
          (result.skin?.score || 0) +
          (result.eyes?.score || 0) +
          (result.symmetry?.score || 0)) /
          4
      )
    : 0;

  return (
    <motion.div
      className="w-full max-w-5xl mx-auto py-8 px-6"
      initial="hidden"
      animate="show"
      variants={STAGGER_CHILDREN_VARIANTS}
    >
      {/* Reset button */}
      <motion.div variants={FADE_UP_ANIMATION_VARIANTS} className="flex justify-center mb-8">
        <button
          onClick={onReset}
          className="flex items-center gap-2 px-5 py-2 rounded-full border border-slate-200 bg-white text-sm font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-all shadow-sm"
        >
          <RefreshCcw className="w-3.5 h-3.5" />
          New Analysis
        </button>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Left Column */}
        <div className="space-y-6">
          {/* Photo */}
          <motion.div
            variants={FADE_UP_ANIMATION_VARIANTS}
            className="relative rounded-3xl overflow-hidden border border-slate-100 shadow-xl bg-white"
          >
            <img
              src={image}
              alt="Your photo"
              className="w-full aspect-square object-cover"
            />
          </motion.div>

          {/* Aesthetic Match */}
          <motion.div
            variants={FADE_UP_ANIMATION_VARIANTS}
            className="bg-gradient-to-r from-indigo-500 to-violet-600 p-6 rounded-2xl text-center shadow-lg shadow-indigo-200/30"
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-white/60">
              Aesthetic Profile
            </span>
            <p className="font-display text-2xl text-white mt-2 leading-tight">
              {result.aesthetic_match || "—"}
            </p>
          </motion.div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Overall Score */}
          <motion.div
            variants={FADE_UP_ANIMATION_VARIANTS}
            className="bg-white p-8 rounded-3xl border border-slate-100 shadow-lg text-center"
          >
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Overall Score
            </span>
            <p className="text-7xl font-display text-slate-900 leading-none my-4">
              {avgScore}
              <span className="text-xl font-normal text-slate-200">/10</span>
            </p>
            <p className="text-sm font-medium text-slate-500">
              {result.overall_aura || "—"}
            </p>
            <div className="mt-6 -mx-2">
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

          {/* Evolution Roadmap */}
          <motion.div
            variants={FADE_UP_ANIMATION_VARIANTS}
            className="bg-slate-900 text-white p-7 rounded-3xl shadow-xl relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-40 h-40 bg-indigo-500/10 rounded-full blur-[60px]" />
            <h3 className="text-lg font-display mb-6 flex items-center gap-2 relative z-10">
              <div className="w-1 h-5 bg-indigo-400 rounded-full" />
              30-Day Evolution Plan
            </h3>
            <div className="space-y-4 relative z-10">
              {result.one_month_plan?.map((p, i) => {
                const parts = p.split(": ");
                const title = parts[0] || p;
                const desc = parts.slice(1).join(": ") || "";
                return (
                  <div
                    key={i}
                    className="flex gap-3 items-start p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
                  >
                    <span className="text-xs font-bold py-1 px-2 rounded-lg bg-indigo-500/20 text-indigo-300 uppercase shrink-0">
                      W{i + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{title}</p>
                      {desc && (
                        <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                          {desc}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>

          {/* Hacks */}
          <motion.div
            variants={FADE_UP_ANIMATION_VARIANTS}
            className="bg-white p-7 rounded-3xl border border-slate-100 shadow-md"
          >
            <h3 className="font-display text-lg mb-5 text-slate-900">
              Actionable Insights
            </h3>
            <div className="space-y-3">
              {result.top_hacks?.map((h, i) => (
                <div
                  key={i}
                  className="flex gap-3 p-4 rounded-xl bg-slate-50/80 border border-slate-100 hover:bg-indigo-50/30 transition-colors"
                >
                  <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {i + 1}
                  </span>
                  <p className="text-sm text-slate-600 font-medium leading-relaxed">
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
