"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Check, RotateCcw, Users, TrendingUp, CalendarDays } from "lucide-react";
import { useSessionStore, useToastStore } from "@/lib/store";
import { readLocal, writeLocal, todayKey } from "@/lib/local-store";
import { db } from "@/lib/firebase";
import { collection, doc, getDoc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import {
  COMMUNITY_COL,
  allCatalogForNow,
  cohortIndexForDate,
  cycleWindow,
  daysLeft,
  normalizeDates,
  readLocalChallenges,
  readParticipantDeltas,
  joinChallenge,
  SEED_CATALOG,
} from "@/lib/community-challenges";
import { deepClean } from "@/lib/deep-clean";

const normalizeProgress = (raw) => {
  const out = {};
  for (const [id, p] of Object.entries(raw || {})) {
    if (!p) continue;
    let dates = p.completedDates;
    if ((!dates || !dates.length) && Array.isArray(p.days) && p.days.length) {
      // Legacy day numbers -> assume consecutive days ending yesterday.
      dates = p.days.map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (p.days.length - i));
        return todayKey(d);
      });
    }
    out[id] = { ...p, completedDates: normalizeDates(dates) };
    delete out[id].days;
  }
  return out;
};

export default function CommunityChallenges() {
  const { user } = useSessionStore();
  const showToast = useToastStore((s) => s.showToast);
  const [remote, setRemote] = useState([]);
  const [local, setLocal] = useState([]);
  const [deltas, setDeltas] = useState({});
  const [progress, setProgress] = useState({});
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState({});
  const [view, setView] = useState("active");
  const today = todayKey();

  // Live Firestore catalog + local fallback.
  useEffect(() => {
    setLocal(readLocalChallenges());
    setDeltas(readParticipantDeltas());
    const refreshLocal = () => setLocal(readLocalChallenges());
    window.addEventListener("l1ft:community", refreshLocal);

    const unsub = onSnapshot(
      collection(db, COMMUNITY_COL),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setRemote(list);
        setLoading(false);
        if (list.length === 0 && user) {
          // Seed the full curated catalog once (rule-compliant creates).
          SEED_CATALOG.forEach((seed) => {
            const seedDoc = {
              seedId: seed.seedId,
              title: seed.title,
              focus: seed.focus,
              days: seed.days,
              cycle: seed.cycle,
              summary: seed.summary,
              tasks: seed.tasks,
              participants: seed.participants,
              activeCount: seed.participants,
              publishedBy: user.uid,
              createdBy: user.uid,
              source: "l1ft",
              createdAt: Date.now(),
              updatedAt: serverTimestamp(),
            };
            setDoc(doc(db, COMMUNITY_COL, seed.seedId), deepClean(seedDoc))
              .catch((e) => console.warn("Seed skipped:", e?.code || e?.message));
          });
        }
      },
      (err) => {
        console.warn("Community challenges sync:", err?.code || err?.message);
        setLoading(false);
      }
    );

    const fallback = setTimeout(() => setLoading(false), 4000);
    return () => {
      unsub();
      clearTimeout(fallback);
      window.removeEventListener("l1ft:community", refreshLocal);
    };
  }, [user]);

  // Personal join / check-in state.
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (user) {
        try {
          const snap = await getDoc(doc(db, `users/${user.uid}/challenges`, "sprints"));
          if (mounted && snap.exists()) setProgress(normalizeProgress(snap.data().progress || {}));
        } catch (e) {
          console.warn("Challenge state load:", e?.code || e?.message);
        }
      } else {
        setProgress(normalizeProgress(readLocal("sprints", {})));
      }
    })();
    return () => { mounted = false; };
  }, [user]);

  const persistProgress = (next) => {
    writeLocal("sprints", next);
    if (user) {
      setDoc(doc(db, `users/${user.uid}/challenges`, "sprints"), { progress: next, updatedAt: serverTimestamp() }, { merge: true })
        .catch((e) => console.warn("Challenge state save:", e?.code || e?.message));
    }
  };

  const challenges = useMemo(() => {
    const map = new Map();
    // Remote docs replace their local seed twin (keyed by seedId).
    for (const c of allCatalogForNow()) map.set(`seed:${c.seedId}`, c);
    for (const c of remote) {
      const idx = c.seedId ? SEED_CATALOG.findIndex((s) => s.seedId === c.seedId) : -1;
      map.set(c.seedId ? `seed:${c.seedId}` : c.id, {
        ...c,
        cohortIndex: idx >= 0 ? idx % 4 : c.cohortIndex,
        ...cycleWindow(c.cycle || "14-day"),
      });
    }
    for (const c of local) {
      const key = c.seedId ? `seed:${c.seedId}` : c.id;
      if (!map.has(key)) map.set(key, { ...c, ...cycleWindow(c.cycle || "14-day") });
    }
    return [...map.values()]
      .map((c) => ({ ...c, activeCount: (c.activeCount ?? c.participants ?? 0) + (deltas[c.id] || 0) }))
      .sort((a, b) => b.activeCount - a.activeCount);
  }, [remote, local, deltas]);

  const cohort = cohortIndexForDate();
  const visible = challenges.filter((c) => {
    const joined = !!progress[c.id]?.joined;
    const inCohort = c.seedId ? c.cohortIndex === cohort : true;
    if (view === "joined") return joined;
    return inCohort || joined;
  });

  const join = async (c) => {
    if (locked[c.id]) return;
    setLocked((l) => ({ ...l, [c.id]: true }));
    setTimeout(() => setLocked((l) => ({ ...l, [c.id]: false })), 800);
    const joined = !!progress[c.id]?.joined;
    const next = { ...progress };
    if (joined) delete next[c.id];
    else next[c.id] = { joined: true, completedDates: normalizeDates(progress[c.id]?.completedDates), joinedAt: Date.now() };
    setProgress(next);
    persistProgress(next);
    const updated = await joinChallenge(c, joined ? -1 : 1);
    if (updated) setDeltas(updated);
  };

  const checkIn = (c) => {
    const p = progress[c.id];
    if (!p?.joined) return;
    const dates = normalizeDates(p.completedDates);
    // Hard daily lock: one calendar day per date.
    if (dates.includes(today) || dates.length >= c.days) return;
    const next = { ...progress, [c.id]: { ...p, completedDates: normalizeDates([...dates, today]), lastCheckIn: Date.now() } };
    setProgress(next);
    persistProgress(next);
    showToast("Challenge checked in", () => {
      const undone = { ...next, [c.id]: { ...next[c.id], completedDates: normalizeDates((next[c.id].completedDates || []).filter((d) => d !== today)) } };
      setProgress(undone);
      persistProgress(undone);
    });
  };

  const undoToday = (c) => {
    const p = progress[c.id];
    const dates = normalizeDates(p?.completedDates);
    if (!dates.includes(today)) return;
    const next = { ...progress, [c.id]: { ...p, completedDates: dates.filter((d) => d !== today) } };
    setProgress(next);
    persistProgress(next);
  };

  const reset = (c) => {
    const next = { ...progress };
    delete next[c.id];
    setProgress(next);
    persistProgress(next);
    joinChallenge(c, -1).then((updated) => { if (updated) setDeltas(updated); });
  };

  const joinedCount = Object.values(progress).filter((p) => p?.joined).length;

  return (
    <div className="w-full">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-6 mb-6">
        <div>
          <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-3">Community challenges</p>
          <h2 className="font-display text-3xl md:text-4xl text-ink tracking-[-0.02em]">Sprints with a finish line.</h2>
          <p className="text-ink-soft text-base mt-2 max-w-xl">24 curated challenges rotating weekly. No points, no badges - just check-ins and a record.</p>
        </div>
        <div className="flex items-center gap-4 font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">
          <span className="inline-flex items-center gap-1.5"><TrendingUp className="w-3.5 h-3.5 text-bronze" /> Trending</span>
          <span className="tabular">{joinedCount} joined</span>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-6">
        <button
          onClick={() => setView("active")}
          aria-pressed={view === "active"}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-mono text-sm uppercase tracking-[0.06em] border transition-colors ${view === "active" ? "bg-forest text-white border-forest" : "bg-card text-ink-soft border-line hover:border-line-strong"}`}
        >
          <CalendarDays className="w-3.5 h-3.5" /> This week · {cohort + 1}/4
        </button>
        <button
          onClick={() => setView("joined")}
          aria-pressed={view === "joined"}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-mono text-sm uppercase tracking-[0.06em] border transition-colors ${view === "joined" ? "bg-forest text-white border-forest" : "bg-card text-ink-soft border-line hover:border-line-strong"}`}
        >
          Joined · {joinedCount}
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((i) => <div key={i} className="h-72 rounded-2xl border border-line bg-card animate-pulse" />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="border border-line rounded-2xl p-10 bg-card text-sm text-ink-soft">
          {view === "joined" ? "You have not joined a sprint yet. Browse this week's challenges and join one." : "No challenges in this cycle yet."}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visible.map((c, idx) => {
            const p = progress[c.id];
            const joined = !!p?.joined;
            const dates = normalizeDates(p?.completedDates);
            const done = dates.length;
            const complete = done >= c.days;
            const doneToday = dates.includes(today);
            const nextDay = Math.min(done + 1, c.days);
            const todayTask = (c.tasks || [])[(nextDay - 1) % Math.max(1, (c.tasks || []).length)] || "Daily check-in";
            const pct = Math.round((done / c.days) * 100);
            const left = daysLeft(c.cycle || "14-day");

            return (
              <motion.article
                key={c.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: Math.min(idx * 0.05, 0.2) }}
                className={`bg-card border rounded-2xl p-6 md:p-7 flex flex-col ${complete ? "border-forest" : "border-line"}`}
              >
                <div className="flex items-center justify-between gap-3 mb-5">
                  <span className="px-3 py-1.5 rounded-full border border-line bg-canvas font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">
                    {c.focus}
                  </span>
                  <span className="font-mono text-sm text-ink-soft tabular">{c.label || cycleWindow(c.cycle || "14-day").label} · {left}d left</span>
                </div>

                <h3 className="font-display text-2xl text-ink tracking-[-0.01em] leading-snug">{c.title}</h3>
                <p className="text-sm text-ink-soft leading-relaxed mt-2">{c.summary}</p>

                <div className="mt-3 flex items-center gap-4 font-mono text-sm text-ink-soft">
                  <span className="inline-flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> {c.activeCount} active</span>
                  <span className="tabular">{c.days} days</span>
                  {c.publishedBy && c.publishedBy !== "l1ft" && <span className="text-bronze">community</span>}
                </div>

                <div className="mt-5 bg-canvas border border-line rounded-xl p-4">
                  <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft mb-2">
                    {complete ? "Sprint complete" : joined ? `Day ${nextDay} focus` : "Sample daily task"}
                  </p>
                  <p className="text-sm text-ink">{complete ? "All check-ins recorded." : todayTask}</p>
                </div>

                <div className="mt-5">
                  <div className="flex items-center justify-between mb-2 font-mono text-sm">
                    <span className="text-ink-soft uppercase tracking-[0.06em]">Progress</span>
                    <span className="text-bronze tabular">{done}/{c.days} · {pct}%</span>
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
                    <button onClick={() => join(c)} disabled={!!locked[c.id]} className="flex-1 py-3 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] disabled:opacity-50 transition-colors">
                      {locked[c.id] ? "Updating…" : "Join sprint"}
                    </button>
                  ) : complete ? (
                    <button onClick={() => reset(c)} className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-full border border-forest/30 text-forest font-mono text-sm uppercase tracking-[0.06em] hover:bg-forest/5 transition-colors">
                      <Check className="w-4 h-4" /> Completed · start again
                    </button>
                  ) : doneToday ? (
                    <div className="flex-1 flex items-center gap-2">
                      <button disabled className="flex-1 py-3 rounded-full bg-forest/10 text-forest font-mono text-sm uppercase tracking-[0.06em] cursor-default">
                        ✓ Done Today · Next day unlocks tomorrow
                      </button>
                      <button
                        onClick={() => undoToday(c)}
                        className="px-4 py-3 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
                      >
                        Undo
                      </button>
                    </div>
                  ) : (
                    <button onClick={() => checkIn(c)} className="flex-1 py-3 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-colors">
                      Check in day {nextDay}
                    </button>
                  )}
                  {joined && !complete && (
                    <button
                      onClick={() => reset(c)}
                      aria-label={`Leave ${c.title}`}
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
