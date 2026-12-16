"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Check, RotateCcw } from "lucide-react";
import { useSessionStore } from "@/lib/store";
import { readLocal, writeLocal } from "@/lib/local-store";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";

const SPRINTS = [
  {
    id: "posture-7",
    title: "7-Day Posture & Neck Alignment Sprint",
    focus: "Posture",
    days: 7,
    summary: "A short reset for forward head and rounded shoulders. Ten minutes a day.",
    tasks: ["Wall chin tucks x10", "Doorway chest stretch 2 min", "Neutral spine check x3", "Dead-bug x8 each side"],
  },
  {
    id: "breath-14",
    title: "14-Day Nasal Breathing & Sleep Consistency",
    focus: "Breathing",
    days: 14,
    summary: "Build a steady sleep window and nasal breathing habit, tracked one day at a time.",
    tasks: ["Nasal breathing block 10 min", "Same bedtime window", "No screens 30 min before bed"],
  },
  {
    id: "desk-5",
    title: "Ergonomic Desk Reset",
    focus: "Workspace",
    days: 5,
    summary: "Five days to fix monitor height, chair setup and the habits that creep back in.",
    tasks: ["Monitor at eye height", "Feet flat, hips above knees", "20-20-20 eye break x3", "Stand and walk 5 min"],
  },
];

const emptyProgress = {};
const daysOf = (progress, id) => progress[id]?.days?.length || 0;

export default function CommunityChallenges() {
  const { user } = useSessionStore();
  const [progress, setProgress] = useState(emptyProgress);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (user) {
        try {
          const snap = await getDoc(doc(db, `users/${user.uid}/challenges`, "sprints"));
          if (mounted && snap.exists()) setProgress(snap.data().progress || {});
        } catch (e) {
          console.error("Sprint load error:", e);
        }
      } else {
        setProgress(readLocal("sprints", {}));
      }
      if (mounted) setLoading(false);
    })();
    return () => { mounted = false; };
  }, [user]);

  const persist = (next) => {
    setProgress(next);
    writeLocal("sprints", next);
    if (user) {
      setDoc(doc(db, `users/${user.uid}/challenges`, "sprints"), { progress: next, updatedAt: serverTimestamp() }, { merge: true })
        .catch((e) => console.error("Sprint save error:", e));
    }
  };

  const join = (sprint) => {
    if (progress[sprint.id]?.joined) return;
    persist({ ...progress, [sprint.id]: { joined: true, days: [], joinedAt: Date.now() } });
  };

  const checkIn = (sprint) => {
    const current = progress[sprint.id];
    if (!current?.joined || current.days.length >= sprint.days) return;
    persist({
      ...progress,
      [sprint.id]: { ...current, days: [...current.days, current.days.length + 1], lastCheckIn: Date.now() },
    });
  };

  const reset = (sprint) => {
    const next = { ...progress };
    delete next[sprint.id];
    persist(next);
  };

  const joinedCount = useMemo(() => Object.values(progress).filter((p) => p.joined).length, [progress]);

  return (
    <div className="w-full">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-6 mb-8">
        <div>
          <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-3">Community challenges</p>
          <h2 className="font-display text-3xl md:text-4xl text-ink tracking-[-0.02em]">Sprints with a finish line.</h2>
          <p className="text-ink-soft text-base mt-2 max-w-xl">Structured, real-world challenges. No points, no badges - just check-ins and a record.</p>
        </div>
        <span className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft tabular">{joinedCount} joined</span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((i) => <div key={i} className="h-72 rounded-2xl border border-line bg-card animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SPRINTS.map((sprint, idx) => {
            const p = progress[sprint.id];
            const joined = !!p?.joined;
            const done = daysOf(progress, sprint.id);
            const complete = done >= sprint.days;
            const nextDay = Math.min(done + 1, sprint.days);
            const todayTask = sprint.tasks[(nextDay - 1) % sprint.tasks.length];
            const pct = Math.round((done / sprint.days) * 100);

            return (
              <motion.article
                key={sprint.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: idx * 0.06 }}
                className={`bg-card border rounded-2xl p-6 md:p-7 flex flex-col ${complete ? "border-forest" : "border-line"}`}
              >
                <div className="flex items-center justify-between gap-3 mb-5">
                  <span className="px-3 py-1.5 rounded-full border border-line bg-canvas font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">
                    {sprint.focus}
                  </span>
                  <span className="font-mono text-sm text-ink-soft tabular">{sprint.days} days</span>
                </div>

                <h3 className="font-display text-2xl text-ink tracking-[-0.01em] leading-snug">{sprint.title}</h3>
                <p className="text-sm text-ink-soft leading-relaxed mt-2">{sprint.summary}</p>

                <div className="mt-5 bg-canvas border border-line rounded-xl p-4">
                  <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft mb-2">
                    {complete ? "Sprint complete" : joined ? `Day ${nextDay} focus` : "Sample daily task"}
                  </p>
                  <p className="text-sm text-ink">{complete ? "All check-ins recorded." : todayTask}</p>
                </div>

                <div className="mt-5">
                  <div className="flex items-center justify-between mb-2 font-mono text-sm">
                    <span className="text-ink-soft uppercase tracking-[0.06em]">Progress</span>
                    <span className="text-bronze tabular">{done}/{sprint.days} · {pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-black/[0.06] overflow-hidden">
                    <div className="h-full bg-forest transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-2 flex items-center justify-between font-mono text-sm text-ink-soft">
                    <span>Streak</span>
                    <span className="tabular">{done} day{done === 1 ? "" : "s"}</span>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2">
                  {!joined ? (
                    <button
                      onClick={() => join(sprint)}
                      className="flex-1 py-3 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-colors"
                    >
                      Join sprint
                    </button>
                  ) : complete ? (
                    <button
                      onClick={() => reset(sprint)}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-full border border-forest/30 text-forest font-mono text-sm uppercase tracking-[0.06em] hover:bg-forest/5 transition-colors"
                    >
                      <Check className="w-4 h-4" /> Completed · start again
                    </button>
                  ) : (
                    <button
                      onClick={() => checkIn(sprint)}
                      className="flex-1 py-3 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-colors"
                    >
                      Check in day {nextDay}
                    </button>
                  )}
                  {joined && !complete && (
                    <button
                      onClick={() => reset(sprint)}
                      aria-label={`Reset ${sprint.title}`}
                      className="w-11 h-11 rounded-full border border-line flex items-center justify-center text-ink-soft hover:text-crimson hover:border-crimson/30 transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
