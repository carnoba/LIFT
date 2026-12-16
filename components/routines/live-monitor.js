"use client";

import { useEffect, useMemo, useState } from "react";
import { useSessionStore } from "@/lib/store";
import { readLocal, todayKey } from "@/lib/local-store";
import { db } from "@/lib/firebase";
import { filterTombstoned, TOMBSTONES } from "@/lib/tombstones";
import { collection, onSnapshot, query } from "firebase/firestore";

const toMillis = (v) => {
  if (!v) return Date.now();
  if (typeof v === "number") return v;
  if (v.toDate) return v.toDate().getTime();
  if (v.seconds) return v.seconds * 1000;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? Date.now() : t;
};

const streakOf = (r) => {
  const start = toMillis(r.startDate);
  const relapses = (r.relapseLog || []).map(toMillis);
  const last = relapses.length ? Math.max(...relapses) : start;
  return Math.max(0, Math.floor((Date.now() - last) / 86400000));
};

const timerSecondsToday = (r) => {
  const today = new Date().toDateString();
  return (r.timerLog || [])
    .filter((l) => new Date(toMillis(l.at)).toDateString() === today)
    .reduce((sum, l) => sum + (l.seconds || 0), 0);
};

const fmtSeconds = (s) => `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;

export default function LiveMonitor({ compact = false, routines: providedRoutines = null }) {
  const { user } = useSessionStore();
  const [loadedRoutines, setLoadedRoutines] = useState([]);

  useEffect(() => {
    if (providedRoutines) return;
    if (user) {
      const unsub = onSnapshot(
        query(collection(db, `users/${user.uid}/routines`)),
        (snap) => setLoadedRoutines(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        (e) => console.warn("Monitor sync error:", e?.code || e?.message)
      );
      return () => unsub();
    }
    const load = () => setLoadedRoutines(readLocal("habits", []));
    load();
    window.addEventListener("l1ft:local", load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener("l1ft:local", load);
      window.removeEventListener("storage", load);
    };
  }, [user, providedRoutines]);

  const routines = useMemo(() => {
    const seen = new Set();
    return filterTombstoned(TOMBSTONES.routines, providedRoutines ?? loadedRoutines).filter((r) => {
      const key = r.id || r.habitName || r.name;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [providedRoutines, loadedRoutines]);

  if (!routines.length) return null;
  const today = todayKey();

  return (
    <section aria-label="Live routine monitor" className="w-full">
      <div className="flex items-center justify-between mb-3">
        <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Live routine monitor</p>
        <span className="font-mono text-sm text-ink-soft tabular">
          {routines.length} active
        </span>
      </div>
      <div className={compact ? "space-y-2" : "grid grid-cols-1 md:grid-cols-3 gap-3"}>
        {routines.map((r) => {
          const done = (r.completedDates || []).includes(today);
          const seconds = timerSecondsToday(r);
          return (
            <div key={r.id || r.habitName} className="border border-line rounded-xl p-4 bg-canvas">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-sm text-ink truncate">{r.habitName || r.name}</p>
                <span className={`w-2 h-2 rounded-full shrink-0 ${done ? "bg-emerald" : "bg-bronze"}`} />
              </div>
              <p className="font-mono text-sm text-ink-soft tabular">
                {done ? "Done today" : "Pending today"} · {streakOf(r)}d streak
              </p>
              <p className="font-mono text-sm text-ink-soft tabular mt-1">
                Timer {seconds ? fmtSeconds(seconds) : "0m 00s"} today
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
