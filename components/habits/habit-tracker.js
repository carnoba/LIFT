"use client";

import { useState, useEffect, useMemo, useRef, useCallback, memo } from "react";
import { useSessionStore, useSyncStore } from "@/lib/store";
import LiveMonitor from "@/components/routines/live-monitor";
import { saveCloudRoutine } from "@/lib/cloud-sync";
import { db } from "@/lib/firebase";
import { 
 collection, 
 addDoc, 
 onSnapshot, 
 query, 
 updateDoc, 
 doc, 
 getDoc,
 Timestamp,
 arrayUnion,
 serverTimestamp,
 deleteDoc
} from "firebase/firestore";
import { motion, AnimatePresence } from "framer-motion";
import { 
 Plus, 
 Flame, 
 Shield, 
 AlertCircle,
 TrendingUp,
 Award,
 ChevronRight,
 Target,
 ArrowLeft,
 Clock,
 History,
 Calendar,
 X as CloseIcon,
 Trash2,
 ChevronLeft as ChevLeft,
 ChevronDown,
 Check,
 Users
} from "lucide-react";
import Link from "next/link";
import TaskTimer from "@/components/routines/task-timer";
import { readToken } from "@/lib/permissions";
import { syncNow } from "@/lib/sync-client";
import { buildUserContext } from "@/lib/user-context";
import { publishChallenge } from "@/lib/community-challenges";
import ConfirmModal from "@/components/confirm-modal";
import { addTrash, removeTrash } from "@/lib/trash-store";
import { restoreTrashItem } from "@/lib/trash-restore";
import { useToastStore } from "@/lib/store";
import { sanitizeText, sanitizeList } from "@/lib/sanitize";
import { readLocal, writeLocal, todayKey } from "@/lib/local-store";

// ===== STABLE ORDER + STREAK =====
const routineTime = (r) => {
  const v = r.createdAt ?? r.startDate ?? r.timestamp;
  if (!v) return 0;
  if (typeof v === "number") return v;
  if (v.toDate) return v.toDate().getTime();
  if (v.seconds) return v.seconds * 1000;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? 0 : t;
};

// Cards never reorder on toggle: immutable creation time, id as tiebreaker.
export const sortRoutines = (list = []) =>
  [...list].sort((a, b) => {
    const ta = routineTime(a);
    const tb = routineTime(b);
    if (ta !== tb) return tb - ta; // newest first, immutable
    return String(a.id || a.habitName || "").localeCompare(String(b.id || b.habitName || ""));
  });

const streakFromDates = (dates = []) => {
  const set = new Set(dates);
  const d = new Date();
  if (!set.has(todayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(todayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
};

// ===== DELETION TOMBSTONES =====
const TOMBSTONE_KEY = "deletedRoutineIds";
const readTombstones = () => new Set(readLocal(TOMBSTONE_KEY, []));
const addTombstone = (id) => { const set = readTombstones(); set.add(id); writeLocal(TOMBSTONE_KEY, [...set]); };

// ===== LIVE TIMER =====
function LiveTimer({ lastStartTime }) {
 const [time, setTime] = useState({ d: 0, h: 0, m: 0, s: 0 });

 useEffect(() => {
 const tick = () => {
 const diff = Date.now() - lastStartTime;
 setTime({
 d: Math.floor(diff / 86400000),
 h: Math.floor((diff % 86400000) / 3600000),
 m: Math.floor((diff % 3600000) / 60000),
 s: Math.floor((diff % 60000) / 1000)
 });
 };
 tick();
 const interval = setInterval(tick, 1000);
 return () => clearInterval(interval);
 }, [lastStartTime]);

 return (
 <div className="flex gap-2">
 {[
 { label: 'Days', value: time.d },
 { label: 'Hrs', value: time.h },
 { label: 'Min', value: time.m },
 { label: 'Sec', value: time.s }
 ].map((t, i) => (
 <div key={i} className="flex flex-col items-center bg-card border border-line rounded-xl px-3 py-2 min-w-[56px]">
 <span className="text-2xl md:text-3xl font-semibold text-ink leading-none tabular-nums">{String(t.value).padStart(2, '0')}</span>
 <span className="text-sm font-semibold text-ink-soft uppercase tracking-[0.1em] mt-1">{t.label}</span>
 </div>
 ))}
 </div>
 );
}

// ===== FULL CALENDAR HEATMAP =====
function FullCalendar({ startDate, relapseLog, currentMonth, onMonthChange }) {
 const calendarData = useMemo(() => {
 const year = currentMonth.getFullYear();
 const month = currentMonth.getMonth();
 const firstDay = new Date(year, month, 1);
 const lastDay = new Date(year, month + 1, 0);
 const today = new Date();
 
 const habitStart = startDate?.toDate ? startDate.toDate() : new Date(startDate || Date.now());

 const days = [];
 // Padding
 for (let i = 0; i < firstDay.getDay(); i++) {
 days.push({ type: 'pad' });
 }
 
 for (let d = 1; d <= lastDay.getDate(); d++) {
 const date = new Date(year, month, d);
 const dateStr = date.toDateString();
 const isToday = dateStr === today.toDateString();
 const isFuture = date > today;
 const isBeforeStart = date < new Date(habitStart.getFullYear(), habitStart.getMonth(), habitStart.getDate());
 
 const isRelapse = (relapseLog || []).some(r => {
 const rd = r.toDate ? r.toDate() : new Date(r);
 return rd.toDateString() === dateStr;
 });

 // Find last relapse before this day to build streak segments
 let status = 'inactive'; // before habit started
 if (!isBeforeStart && !isFuture) {
 status = isRelapse ? 'relapse' : 'clean';
 } else if (isFuture) {
 status = 'future';
 }

 days.push({ type: 'day', day: d, status, isToday });
 }
 return days;
 }, [startDate, relapseLog, currentMonth]);

 const monthStr = currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

 // Stats
 const cleanDays = calendarData.filter(d => d.status === 'clean').length;
 const relapseDays = calendarData.filter(d => d.status === 'relapse').length;
 const totalTracked = cleanDays + relapseDays;
 const successRate = totalTracked > 0 ? Math.round((cleanDays / totalTracked) * 100) : 0;

 return (
 <div className="space-y-6">
 {/* Month Navigation */}
 <div className="flex items-center justify-between">
 <button 
 onClick={() => onMonthChange(-1)} 
 className="w-8 h-8 rounded-lg bg-black/[0.04] border border-line flex items-center justify-center text-ink-soft hover:text-ink transition-all active:scale-95"
 >
 <ChevLeft className="w-3.5 h-3.5" />
 </button>
 <div className="text-center">
 <span className="text-sm font-semibold text-ink uppercase tracking-tight">{monthStr}</span>
 </div>
 <button 
 onClick={() => onMonthChange(1)} 
 className="w-8 h-8 rounded-lg bg-black/[0.04] border border-line flex items-center justify-center text-ink-soft hover:text-ink transition-all active:scale-95"
 >
 <ChevronRight className="w-3.5 h-3.5" />
 </button>
 </div>

 {/* Day Headers */}
 <div className="grid grid-cols-7 gap-1.5">
 {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
 <span key={`h-${i}`} className="text-sm font-semibold text-ink-soft text-center uppercase tracking-[0.06em]">{d}</span>
 ))}
 </div>

 {/* Calendar Grid */}
 <div className="grid grid-cols-7 gap-1.5">
 {calendarData.map((d, i) => {
 if (d.type === 'pad') return <div key={`p-${i}`} />;
 
 const colors = {
 clean: 'bg-emerald-500 text-white shadow-sm shadow-emerald-200',
 relapse: 'bg-red-500 text-white shadow-sm shadow-red-200',
 future: 'bg-black/[0.04] text-[#6F6B62]',
 inactive: 'bg-black/[0.04] text-[#6F6B62]'
 };
 
 return (
 <div 
 key={`d-${i}`} 
 className={`h-8 rounded-lg flex items-center justify-center text-sm font-semibold relative transition-all ${colors[d.status]} ${d.isToday ? 'ring-2 ring-bronze ring-offset-1' : ''}`}
 title={d.status === 'clean' ? '✅ Clean Day' : d.status === 'relapse' ? '❌ Setback' : ''}
 >
 {d.day}
 </div>
 );
 })}
 </div>

 {/* Legend + Stats */}
 <div className="grid grid-cols-3 gap-3 pt-2">
 <div className="bg-emerald-50 rounded-xl p-3 text-center border border-emerald-100">
 <span className="text-lg font-semibold text-emerald-600 block leading-none">{cleanDays}</span>
 <span className="text-sm font-semibold text-emerald-400 uppercase tracking-[0.06em]">Clean Days</span>
 </div>
 <div className="bg-red-50 rounded-xl p-3 text-center border border-red-100">
 <span className="text-lg font-semibold text-red-500 block leading-none">{relapseDays}</span>
 <span className="text-sm font-semibold text-red-400 uppercase tracking-[0.06em]">Setbacks</span>
 </div>
 <div className="bg-bronze/[0.10] rounded-xl p-3 text-center border border-bronze/20">
 <span className="text-lg font-semibold text-bronze block leading-none">{successRate}%</span>
 <span className="text-sm font-semibold text-bronze/80 uppercase tracking-[0.06em]">Success</span>
 </div>
 </div>
 </div>
 );
}

// ===== MAIN TRACKER =====
const RoutineCard = memo(function RoutineCard({
  habit,
  isExpanded,
  focused,
  calendarMonth,
  onMonthChange,
  publishMsg,
  onToggle,
  onCheckIn,
  onUndo,
  onDelete,
  onPublish,
  onRelapse,
}) {
  const doneToday = (habit.completedDates || []).includes(todayKey());
  const doneCount = Math.min(habit.duration || 28, new Set(habit.completedDates || []).size);

  return (
 <motion.div
 key={habit.id}
 id={`routine-${habit.id}`}
 layout
 className={`bg-card border rounded-2xl relative overflow-hidden group hover:shadow-card transition-all shadow-sm ${focused ? "border-bronze ring-2 ring-bronze/30" : "border-line"}`}
 >
 <div className="absolute top-0 right-0 w-40 h-40 bg-bronze/[0.10] rounded-full blur-[80px] -mr-20 -mt-20 opacity-30" />
 
<div className="p-5 md:p-7">
  {/* Compact header */}
  <div className="flex items-start justify-between gap-4">
    <button
      onClick={() => onToggle(habit.id)}
      aria-expanded={isExpanded}
      className="flex items-start gap-4 text-left min-w-0 flex-1"
    >
      <div className="w-11 h-11 rounded-xl bg-black/[0.04] border border-line flex items-center justify-center text-bronze shrink-0">
        <Shield className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <h3 className="text-xl md:text-2xl font-semibold text-ink leading-tight truncate">{habit.habitName}</h3>
        <div className="flex flex-wrap items-center gap-2 mt-2 font-mono text-sm text-ink-soft">
          <span className="text-bronze uppercase tracking-[0.06em]">{habit.focus || "Structure"}</span>
          <span className="px-2 py-0.5 rounded-full border border-line bg-canvas tabular">{doneCount}/{habit.duration || 28} days</span>
          <span className={`px-2 py-0.5 rounded-full border ${doneToday ? "border-emerald/25 text-emerald bg-emerald/5" : "border-line text-ink-soft"}`}>
            {doneToday ? "Done today" : "Pending"}
          </span>
        </div>
      </div>
    </button>
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        onClick={() => onCheckIn(habit)}
        disabled={doneToday}
        aria-label={doneToday ? "Already checked in today" : "Quick check-in for today"}
        title={doneToday ? "Next day unlocks tomorrow" : "Mark today done"}
        className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${doneToday ? "border-emerald/25 bg-emerald/5 text-emerald cursor-default" : "border-line bg-card text-ink-soft hover:text-forest hover:border-forest/30"}`}
      >
        <Check className="w-4 h-4" />
      </button>
      <button
        onClick={() => onDelete(habit)}
        aria-label={`Delete ${habit.habitName}`}
        className="w-9 h-9 rounded-lg border border-line bg-card flex items-center justify-center text-ink-soft hover:text-crimson hover:border-crimson/30 transition-colors"
      >
        <Trash2 className="w-4 h-4" />
      </button>
      <button
        onClick={() => onToggle(habit.id)}
        aria-label={isExpanded ? "Collapse routine" : "Expand routine"}
        className="w-9 h-9 rounded-lg border border-line bg-card flex items-center justify-center text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
      >
        <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
      </button>
    </div>
  </div>

  <AnimatePresence initial={false}>
    {isExpanded && (
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: "auto", opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="overflow-hidden"
      >
        <div className="pt-6 mt-5 border-t border-line space-y-6">
          {/* Routine progress + daily lock */}
          <div className="p-5 rounded-xl border border-line bg-canvas">
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">Routine progress</span>
              <span className="font-mono text-sm text-bronze tabular">{doneCount}/{habit.duration || 28}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-black/[0.06] overflow-hidden mb-4">
              <div className="h-full rounded-full bg-forest transition-all duration-700" style={{ width: `${Math.min(100, (doneCount / (habit.duration || 28)) * 100)}%` }} />
            </div>
            <div className="flex items-center gap-2 min-h-[48px]">
              <button
                onClick={() => onCheckIn(habit)}
                disabled={doneToday}
                className={`flex-1 py-3 rounded-lg font-mono text-sm uppercase tracking-[0.06em] transition-colors ${
                  doneToday
                    ? "bg-forest text-white cursor-default"
                    : "bg-card border border-line text-ink hover:border-line-strong"
                }`}
              >
                {doneToday ? "✓ Done Today · Next day unlocks tomorrow" : "Mark today done"}
              </button>
              {doneToday && (
                <button
                  onClick={() => onUndo(habit.id)}
                  className="px-4 py-3 rounded-lg border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
                >
                  Undo
                </button>
              )}
            </div>
          </div>

          {/* Tasks & timers */}
          {(habit.tasks || []).length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">Tasks &amp; timers</p>
              {habit.tasks.map((t, i) => (
                <TaskTimer
                  key={`${habit.id}-${i}`}
                  task={t}
                  done={doneToday}
                  onFinish={(seconds) => logTimerSession(habit, t, seconds)}
                />
              ))}
            </div>
          )}

          {/* Live streak */}
          <div className="p-5 md:p-6 bg-[#EFEBE3] rounded-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-bronze/10 rounded-full blur-[40px] -mr-12 -mt-12" />
            <div className="relative z-10">
              <span className="text-sm font-semibold text-ink-soft uppercase tracking-[0.08em] block mb-4">Current Streak - Live</span>
              <LiveTimer lastStartTime={habit.lastStartTime} />
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-black/[0.04] rounded-xl p-4 text-center border border-line">
              <span className="text-2xl font-semibold text-ink block leading-none">{habit.currentStreak}</span>
              <span className="text-sm font-semibold text-ink-soft uppercase tracking-[0.06em] mt-1 block">Current Days</span>
            </div>
            <div className="bg-bronze/[0.10] rounded-xl p-4 text-center border border-bronze/20">
              <span className="text-2xl font-semibold text-bronze block leading-none">{habit.longestStreak}</span>
              <span className="text-sm font-semibold text-bronze/80 uppercase tracking-[0.06em] mt-1 block">Best Streak</span>
            </div>
            <div className="bg-emerald-50 rounded-xl p-4 text-center border border-emerald-100">
              <span className="text-2xl font-semibold text-emerald-600 block leading-none">{habit.totalClean}</span>
              <span className="text-sm font-semibold text-emerald uppercase tracking-[0.06em] mt-1 block">Clean Days</span>
            </div>
            <div className="bg-red-50 rounded-xl p-4 text-center border border-red-100">
              <span className="text-2xl font-semibold text-red-500 block leading-none">{habit.totalRelapses}</span>
              <span className="text-sm font-semibold text-crimson uppercase tracking-[0.06em] mt-1 block">Setbacks</span>
            </div>
          </div>

          {/* Calendar */}
          <div className="border-t border-line pt-4">
            <FullCalendar
              startDate={habit.startDate}
              relapseLog={habit.relapseLog || []}
              currentMonth={calendarMonth}
              onMonthChange={onMonthChange}
            />
          </div>

          {/* Publish to community */}
          <button
            onClick={() => onPublish(habit)}
            className="w-full py-4 bg-forest text-white rounded-xl font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <Users className="w-4 h-4" /> Publish to Community
          </button>
          {publishMsg && (
            <p className="text-sm text-ink-soft leading-relaxed">{publishMsg}</p>
          )}

          {/* Relapse */}
          <button
            onClick={() => onRelapse(habit)}
            className="w-full py-5 bg-card border-2 border-line rounded-2xl text-ink-soft font-semibold text-sm tracking-[0.06em] uppercase hover:bg-red-50 hover:text-red-500 hover:border-red-200 transition-all active:scale-[0.98]"
          >
            Report Setback
          </button>
        </div>
      </motion.div>
    )}
  </AnimatePresence>
</div>

 </motion.div>
  );
});


export default function HabitTracker({ focusRoutine = "" }) {
 const { user } = useSessionStore();
 const showToast = useToastStore((s) => s.showToast);
 const [habits, setHabits] = useState([]);
 const [loading, setLoading] = useState(true);
 const [showAddModal, setShowAddModal] = useState(false);
 const [newHabitName, setNewHabitName] = useState("");
 const [newHabitFocus, setNewHabitFocus] = useState("Structure");
 const [newHabitDuration, setNewHabitDuration] = useState(28);
 const [newHabitTasks, setNewHabitTasks] = useState("");
 const [relapseModal, setRelapseModal] = useState(null);
 const [calendarMonth, setCalendarMonth] = useState(new Date());
 const [deleteModal, setDeleteModal] = useState(null);
 const [expandedRoutineIds, setExpandedRoutineIds] = useState(new Set());
 const [publishMsgs, setPublishMsgs] = useState({});
 const habitsRef = useRef(habits);
 habitsRef.current = habits;
 const opVersionRef = useRef({});
 const inFlightRef = useRef(new Map());
 const writeChainRef = useRef(new Map());

 const beginOp = (id) => {
 const version = (opVersionRef.current[id] || 0) + 1;
 opVersionRef.current[id] = version;
 inFlightRef.current.set(id, (inFlightRef.current.get(id) || 0) + 1);
 return version;
 };
 const endOp = (id) => {
 const n = (inFlightRef.current.get(id) || 1) - 1;
 if (n <= 0) inFlightRef.current.delete(id);
 else inFlightRef.current.set(id, n);
 };
 // Serializes writes per routine so the last click wins on the server too.
 const queueWrite = (id, fn) => {
 const prev = writeChainRef.current.get(id) || Promise.resolve();
 const next = prev.then(fn).catch((e) => console.warn("Routine write failed:", e?.code || e?.message));
 writeChainRef.current.set(id, next);
 return next;
 };


 // ===== REALTIME FIREBASE SYNC =====
 useEffect(() => {
 if (!user) return;
 const q = query(collection(db, `users/${user.uid}/routines`));
 const unsub = onSnapshot(q, (snap) => {
 useSyncStore.getState().setSync("synced");
 const hList = snap.docs.map(d => {
 const data = d.data();
 let lastTime = data.startDate?.toDate ? data.startDate.toDate().getTime() : Date.now();
 if (data.relapseLog && data.relapseLog.length > 0) {
 const lastR = data.relapseLog[data.relapseLog.length - 1];
 lastTime = lastR.toDate ? lastR.toDate().getTime() : lastR;
 }
 return {
 id: d.id,
 ...data,
 completedDates: [...new Set(data.completedDates || [])],
 lastStartTime: lastTime,
 currentStreak: calcStreak(data.startDate, data.relapseLog),
 totalClean: calcTotalClean(data.startDate, data.relapseLog),
 totalRelapses: (data.relapseLog || []).length,
 longestStreak: calcLongestStreak(data.startDate, data.relapseLog)
 };
 });
 const tombstones = readTombstones();
 setHabits((prev) => {
 const byId = new Map(prev.map((h) => [h.id, h]));
 const merged = hList
 .filter((h) => !tombstones.has(h.id))
 .map((h) => {
 // Never let a stale snapshot revert a routine with a write in flight.
 if (!inFlightRef.current.has(h.id)) return h;
 const local = byId.get(h.id);
 return local
 ? { ...h, completedDates: local.completedDates, days: local.days, currentStreak: local.currentStreak }
 : h;
 });
 return sortRoutines(merged);
 });
 setLoading(false);
 }, (err) => {
 console.error("Routine listener error:", err?.code, err?.message);
 useSyncStore.getState().setSync("local", `${err?.code || "error"}: ${err?.message || "listener failed"}`);
 setLoading(false);
 });
 return () => unsub();
 }, [user]);

 // ===== GUEST MODE (localStorage) =====
 useEffect(() => {
 if (user) return;
 const loadGuest = () => {
 const tombstones = readTombstones();
 const stored = readLocal("habits", []).filter((h) => !tombstones.has(h.id));
 setHabits(sortRoutines(stored.map(decorateHabit)));
 setLoading(false);
 };
 loadGuest();
 window.addEventListener("l1ft:restored", loadGuest);
 return () => window.removeEventListener("l1ft:restored", loadGuest);
 }, [user]);

 // Push the current routine slices to any connected AI agent.
 useEffect(() => {
 const token = readToken();
 if (!token || habits.length === 0) return;
 const ctx = buildUserContext([], habits);
 syncNow(token, { routines: ctx.routines });
 }, [habits]);

 const decorateHabit = (h) => ({
 ...h,
 lastStartTime: (() => {
 let t = h.startDate?.toDate ? h.startDate.toDate().getTime() : h.startDate || Date.now();
 if (h.relapseLog?.length) {
 const last = h.relapseLog[h.relapseLog.length - 1];
 t = last?.toDate ? last.toDate().getTime() : last;
 }
 return t;
 })(),
 currentStreak: calcStreak(h.startDate, h.relapseLog),
 totalClean: calcTotalClean(h.startDate, h.relapseLog),
 totalRelapses: (h.relapseLog || []).length,
 longestStreak: calcLongestStreak(h.startDate, h.relapseLog),
 completedDates: h.completedDates || [],
 });

 const persistGuestHabits = (list) => {
 writeLocal("habits", list.map((h) => ({
 id: h.id,
 habitName: h.habitName,
 focus: h.focus || "Structure",
 duration: h.duration || 28,
 tasks: h.tasks || [],
 startDate: h.startDate?.toDate ? h.startDate.toDate().getTime() : h.startDate,
 relapseLog: (h.relapseLog || []).map((r) => (r?.toDate ? r.toDate().getTime() : r)),
 completedDates: h.completedDates || [],
 timerLog: h.timerLog || [],
 status: h.status || "Active",
 })));
 };

 useEffect(() => {
 if (!focusRoutine || !habits.length) return;
 const target = habits.find((h) => h.habitName === focusRoutine);
 if (!target) return;
 setExpandedRoutineIds(new Set([target.id]));
 const t = setTimeout(() => {
 document.getElementById(`routine-${target.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
 }, 250);
 return () => clearTimeout(t);
 }, [focusRoutine, habits]);

 const calcStreak = (startDate, relapseLog) => {
 if (!startDate) return 0;
 let lastStart = startDate.toDate ? startDate.toDate().getTime() : startDate;
 if (relapseLog && relapseLog.length > 0) {
 const last = relapseLog[relapseLog.length - 1];
 lastStart = last.toDate ? last.toDate().getTime() : last;
 }
 return Math.floor((Date.now() - lastStart) / 86400000);
 };

 const calcTotalClean = (startDate, relapseLog) => {
 if (!startDate) return 0;
 const start = startDate.toDate ? startDate.toDate().getTime() : startDate;
 const totalDays = Math.floor((Date.now() - start) / 86400000);
 return Math.max(0, totalDays - (relapseLog || []).length);
 };

 const calcLongestStreak = (startDate, relapseLog) => {
 if (!startDate) return 0;
 const start = startDate.toDate ? startDate.toDate() : new Date(startDate);
 const relapseDates = (relapseLog || []).map(r => r.toDate ? r.toDate() : new Date(r)).sort((a, b) => a - b);
 
 if (relapseDates.length === 0) return Math.floor((Date.now() - start.getTime()) / 86400000);
 
 let max = Math.floor((relapseDates[0].getTime() - start.getTime()) / 86400000);
 for (let i = 1; i < relapseDates.length; i++) {
 const diff = Math.floor((relapseDates[i].getTime() - relapseDates[i-1].getTime()) / 86400000);
 max = Math.max(max, diff);
 }
 // Check current streak too
 const currentStreak = Math.floor((Date.now() - relapseDates[relapseDates.length - 1].getTime()) / 86400000);
 return Math.max(max, currentStreak);
 };

 const handleCreateHabit = async (e) => {
 e.preventDefault();
 if (!newHabitName.trim()) return;
 const cleanName = sanitizeText(newHabitName, 80);
 const cleanFocus = sanitizeText(newHabitFocus, 40);
 const cleanTasks = sanitizeList(newHabitTasks.split("\n").map((t) => t.trim()).filter(Boolean), 10, 120);
 if (!user) {
 const next = [decorateHabit({
 id: `local-${Date.now()}`,
 habitName: cleanName,
 focus: cleanFocus,
 duration: Number(newHabitDuration) || 28,
 tasks: cleanTasks,
 startDate: Date.now(),
 relapseLog: [],
 completedDates: [],
 status: "Active",
 }), ...habits];
 setHabits(next);
 persistGuestHabits(next);
 setNewHabitName("");
 setNewHabitTasks("");
 setNewHabitDuration(28);
 setShowAddModal(false);
 return;
 }
 try {
 await saveCloudRoutine(user.uid, {
 habitName: cleanName,
 focus: cleanFocus,
 duration: Number(newHabitDuration) || 28,
 tasks: cleanTasks,
 startDate: serverTimestamp(),
 currentStreak: 0,
 bestStreak: 0,
 relapseLog: [],
 status: "Active",
 createdAt: serverTimestamp()
 });
 setNewHabitName("");
 setShowAddModal(false);
 } catch (err) { console.error(err); }
 };

 const handleRelapse = async (habit) => {
 if (!user) {
 const next = habits.map((h) => h.id === habit.id ? decorateHabit({ ...h, relapseLog: [...(h.relapseLog || []), Date.now()] }) : h);
 setHabits(next);
 persistGuestHabits(next);
 setRelapseModal(habit);
 return;
 }
 try {
 const habitRef = doc(db, `users/${user.uid}/routines`, habit.id);
 const currentDays = calcStreak(habit.startDate, habit.relapseLog);
 const docSnap = await getDoc(habitRef);
 const best = docSnap.data()?.bestStreak || 0;
 await updateDoc(habitRef, {
 relapseLog: arrayUnion(Timestamp.now()),
 bestStreak: Math.max(best, currentDays)
 });
 setRelapseModal(habit);
 } catch (err) { console.error(err); }
 };

 const handleDeleteHabit = async (habitId) => {
 const habit = habits.find((h) => h.id === habitId) || deleteModal;
 // Close the confirmation synchronously, before any async work.
 setDeleteModal(null);
 addTombstone(habitId);
 setHabits((prev) => prev.filter((h) => h.id !== habitId));
 writeLocal("habits", readLocal("habits", []).filter((h) => h.id !== habitId));

 const trash = await addTrash({ kind: "routine", label: habit?.habitName || "Routine", data: habit });
 showToast("Routine deleted", async () => {
 await restoreTrashItem(trash);
 await removeTrash(trash.id);
 if (!user) {
 const tombstones = readTombstones();
 setHabits(readLocal("habits", []).filter((h) => !tombstones.has(h.id)).map(decorateHabit));
 }
 });

 const refs = [];
 if (user && habitId && !String(habitId).startsWith("local-")) {
 refs.push(
 doc(db, `users/${user.uid}/routines`, habitId),
 doc(db, `users/${user.uid}/habits`, habitId),
 doc(db, "routines", habitId)
 );
 }
 const outcomes = await Promise.allSettled(refs.map((ref) => deleteDoc(ref)));
 const failed = outcomes.filter((o) => o.status === "rejected" && o.reason?.code !== "not-found");
 if (failed.length) console.warn("Routine delete partial:", failed.map((x) => x.reason?.code));

 const token = readToken();
 if (token) {
 const ctx = buildUserContext([], habits.filter((h) => h.id !== habitId));
 syncNow(token, { routines: ctx.routines });
 }
 };

 const handleCheckInToday = useCallback((habit) => {
 const key = todayKey();
 const current = habitsRef.current.find((h) => h.id === habit.id);
 if (!current || [...new Set(current.completedDates || [])].includes(key)) return;
 const dates = [...new Set([...(current.completedDates || []), key])];
 const patch = { completedDates: dates, days: dates.length, currentStreak: streakFromDates(dates) };
 const next = sortRoutines(habitsRef.current.map((h) => (h.id === habit.id ? { ...h, ...patch } : h)));
 setHabits(next);
 persistGuestHabits(next);
 showToast("Checked in today", () => undoCheckIn(habit.id));

 if (!user) return;
 beginOp(habit.id);
 queueWrite(habit.id, async () => {
 await updateDoc(doc(db, `users/${user.uid}/routines`, habit.id), { completedDates: arrayUnion(key) });
 }).finally(() => endOp(habit.id));
 }, [user, showToast]);

const undoCheckIn = useCallback((habitId) => {
 const key = todayKey();
 const current = habitsRef.current.find((h) => h.id === habitId);
 if (!current) return;
 const dates = [...new Set((current.completedDates || []).filter((d) => d !== key))];
 const streak = streakFromDates(dates);
 // Strip today from every legacy progress field at once.
 const patch = { completedDates: dates, completions: [], lastCompletedDate: null, lastCheckIn: null, days: dates.length, currentStreak: streak };
 const next = sortRoutines(habitsRef.current.map((h) => (h.id === habitId ? { ...h, ...patch } : h)));
 setHabits(next);
 persistGuestHabits(next);

 const token = readToken();
 if (token) {
 const ctx = buildUserContext([], next);
 syncNow(token, { routines: ctx.routines });
 }
 if (!user) return;
 beginOp(habitId);
 queueWrite(habitId, async () => {
 await updateDoc(doc(db, `users/${user.uid}/routines`, habitId), {
 completedDates: arrayRemove(key),
 completions: [],
 lastCompletedDate: null,
 lastCheckIn: null,
 days: dates.length,
 currentStreak: streak,
 });
 }).finally(() => endOp(habitId));
 }, [user]);

 const logTimerSession = async (habit, task, seconds) => {
 const today = todayKey();
 const entry = { task, seconds, at: Date.now() };
 if (user) {
 try {
 const ref = doc(db, `users/${user.uid}/routines`, habit.id);
 const patch = { timerLog: arrayUnion(entry) };
 if (!(habit.completedDates || []).includes(today)) patch.completedDates = arrayUnion(today);
 await updateDoc(ref, patch);
 } catch (err) { console.error("Timer log error:", err); }
 return;
 }
 const next = habits.map((h) => h.id === habit.id
 ? {
 ...h,
 timerLog: [...(h.timerLog || []), entry],
 completedDates: (h.completedDates || []).includes(today) ? h.completedDates : [...(h.completedDates || []), today],
 }
 : h);
 setHabits(next);
 persistGuestHabits(next);
 };

 const toggleRoutine = (id) => {
 setExpandedRoutineIds((prev) => {
 const next = new Set(prev);
 if (next.has(id)) next.delete(id);
 else next.add(id);
 return next;
 });
 };

 const handlePublish = async (habit) => {
 const res = await publishChallenge({
 title: habit.habitName,
 focus: habit.focus || "Structure",
 days: habit.duration || 7,
 tasks: habit.tasks || [],
 summary: `Shared routine ? ${(habit.tasks || []).length} tasks`,
 publishedBy: user?.uid || "guest",
 source: "user",
 });
 setPublishMsgs((prev) => ({
 ...prev,
 [habit.id]: res.cloud
 ? "Published to Community Challenges."
 : "Saved to your local community feed. Sign in to publish publicly.",
 }));
 };

 const handleMonthChange = (dir) => {
 setCalendarMonth(prev => {
 const n = new Date(prev);
 n.setMonth(n.getMonth() + dir);
 return n;
 });
 };


 const cardHandlersRef = useRef({});
 cardHandlersRef.current = { toggleRoutine, handleCheckInToday, undoCheckIn, setDeleteModal, handlePublish, handleRelapse };

 return (
 <div className="w-full space-y-12">
 {/* Live monitor shares this filtered state, so deletes update it instantly. */}
 <LiveMonitor routines={habits} />

 {/* Header */}
 <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-8">
 <div className="space-y-4 text-center md:text-left">
 <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium uppercase tracking-[0.06em] text-ink-soft hover:text-bronze transition-all group">
 <ArrowLeft className="w-3 h-3 group-hover:-translate-x-1 transition-transform" />
 Back to Home
 </Link>
 <div className="space-y-1">
 <span className="font-mono text-sm uppercase tracking-[0.08em] text-bronze block">Routines</span>
 <h1 className="text-5xl md:text-7xl font-display tracking-[-0.02em] text-ink leading-[0.9]">
 My routines<span className="text-bronze">.</span>
 </h1>
 </div>
 <p className="text-ink-soft text-sm">Build a routine, check in daily, keep the record.</p>
 {!user && <p className="font-mono text-sm text-bronze">Guest mode - saved in this browser</p>}
 </div>
 <button 
 onClick={() => setShowAddModal(true)}
 className="px-8 py-5 rounded-full bg-forest text-white flex items-center justify-center gap-3 font-medium text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-all active:scale-95"
 >
 <Plus className="w-4 h-4" />
 New routine
 </button>
 </div>

 {/* Habit Cards */}
 {loading ? (
 <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
 {[1, 2].map(i => <div key={i} className="h-72 bg-card animate-pulse rounded-2xl border border-line" />)}
 </div>
 ) : habits.length === 0 ? (
 <div className="p-20 text-center bg-card rounded-[64px] border border-dashed border-line shadow-sm">
 <Target className="w-12 h-12 text-[#6F6B62] mx-auto mb-6" />
 <p className="text-ink-soft font-bold uppercase tracking-[0.06em] text-sm mb-6">No habits tracked yet</p>
 <button 
 onClick={() => setShowAddModal(true)}
 className="text-bronze font-medium uppercase text-sm underline underline-offset-8 decoration-line decoration-4 hover:decoration-bronze transition-all"
 >
 Create your first routine
 </button>
 </div>
 ) : (
 <div className="space-y-8">
 {habits.map((habit) => {
 return (
 <RoutineCard
 key={habit.id}
 habit={habit}
 isExpanded={expandedRoutineIds.has(habit.id)}
 focused={focusRoutine === habit.habitName}
 calendarMonth={calendarMonth}
 onMonthChange={handleMonthChange}
 publishMsg={publishMsgs[habit.id] || null}
 onToggle={(id) => cardHandlersRef.current.toggleRoutine(id)}
 onCheckIn={(h) => cardHandlersRef.current.handleCheckInToday(h)}
 onUndo={(id) => cardHandlersRef.current.undoCheckIn(id)}
 onDelete={(h) => cardHandlersRef.current.setDeleteModal(h)}
 onPublish={(h) => cardHandlersRef.current.handlePublish(h)}
 onRelapse={(h) => cardHandlersRef.current.handleRelapse(h)}
 />
 );
 })}
 </div>
 )}

 {/* ===== ADD MODAL ===== */}
 <AnimatePresence>
 {showAddModal && (
 <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
 <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-canvas/95" onClick={() => setShowAddModal(false)} />
 <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="relative z-10 w-full max-w-lg bg-card rounded-2xl p-8 md:p-12 border border-line shadow-panel">
 <button onClick={() => setShowAddModal(false)} className="absolute top-8 right-8 w-10 h-10 bg-black/[0.04] rounded-full flex items-center justify-center text-ink-soft hover:text-ink transition-all">
 <CloseIcon className="w-4 h-4" />
 </button>
 <h2 className="text-3xl font-display text-ink mb-8">New routine</h2>
 <form onSubmit={handleCreateHabit} className="space-y-8">
 <div>
 <label className="text-sm font-semibold text-ink-soft uppercase tracking-[0.06em] block mb-4">What do you want to stop or start?</label>
 <input 
 autoFocus type="text"
 className="w-full bg-black/[0.04] border-2 border-line rounded-2xl px-6 py-5 text-ink font-semibold text-lg placeholder:text-[#6F6B62] focus:border-bronze/50 outline-none transition-all shadow-inner"
 placeholder="e.g. Morning posture reset"
 value={newHabitName}
 onChange={(e) => setNewHabitName(e.target.value)}
 />
 </div>
 <div className="grid grid-cols-2 gap-4">
 <div>
 <label className="text-sm font-semibold text-ink-soft uppercase tracking-[0.06em] block mb-2">Target focus</label>
 <select
 value={newHabitFocus}
 onChange={(e) => setNewHabitFocus(e.target.value)}
 className="w-full bg-black/[0.04] border border-line rounded-xl px-4 py-3 text-ink text-sm focus:border-bronze/50 outline-none"
 >
 {["Structure","Symmetry","Skin","Definition","Posture","Breathing"].map((o) => <option key={o} value={o}>{o}</option>)}
 </select>
 </div>
 <div>
 <label className="text-sm font-semibold text-ink-soft uppercase tracking-[0.06em] block mb-2">Duration (days)</label>
 <input
 type="number" min="1" max="365"
 value={newHabitDuration}
 onChange={(e) => setNewHabitDuration(e.target.value)}
 className="w-full bg-black/[0.04] border border-line rounded-xl px-4 py-3 text-ink text-sm focus:border-bronze/50 outline-none tabular"
 />
 </div>
 </div>
 <div>
 <label className="text-sm font-semibold text-ink-soft uppercase tracking-[0.06em] block mb-2">Daily tasks (one per line, optional)</label>
 <textarea
 rows={3}
 value={newHabitTasks}
 onChange={(e) => setNewHabitTasks(e.target.value)}
 placeholder={"Chin tucks x10\nDoorway stretch 2 min"}
 className="w-full bg-black/[0.04] border border-line rounded-xl px-4 py-3 text-ink text-sm placeholder:text-[#6F6B62] focus:border-bronze/50 outline-none resize-none"
 />
 </div>
 <button 
 type="submit" disabled={!newHabitName.trim()}
 className="w-full py-5 bg-forest text-white font-medium uppercase text-sm tracking-[0.06em] rounded-xl hover:bg-[#254D38] transition-all active:scale-95 disabled:opacity-40"
 >
 Create routine
 </button>
 </form>
 </motion.div>
 </div>
 )}
 </AnimatePresence>

 <ConfirmModal
 open={!!deleteModal}
 title={deleteModal ? `Delete "${deleteModal.habitName}"?` : "Delete routine?"}
 message="It moves to Recently Deleted for 24 hours, so you can undo or restore it."
 confirmLabel="Delete routine"
 onCancel={() => setDeleteModal(null)}
 onConfirm={() => handleDeleteHabit(deleteModal.id)}
 />

 {/* ===== RELAPSE MODAL ===== */}
 <AnimatePresence>
 {relapseModal && (
 <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
 <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-ink/40" onClick={() => setRelapseModal(null)} />
 <motion.div initial={{ scale: 0.9, opacity: 0, y: 30 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 30 }} className="relative z-10 w-full max-w-lg bg-card rounded-2xl p-12 text-center shadow-panel overflow-hidden">
 <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-orange-400 to-red-500" />
 <div className="w-20 h-20 bg-orange-50 rounded-[28px] flex items-center justify-center mx-auto mb-8 shadow-xl ">
 <TrendingUp className="w-10 h-10 text-orange-500" />
 </div>
 <h2 className="text-4xl font-semibold text-ink uppercase tracking-tighter mb-4 leading-none">Resets Happen.</h2>
 <p className="text-ink-soft font-medium mb-10 text-base leading-relaxed max-w-[80%] mx-auto">
 Don&apos;t let a setback define you, {user.displayName?.split(' ')[0] || 'there'}. Your progress is not lost - every clean day still counts.
 </p>
 <div className="space-y-4">
 <button 
 onClick={() => setRelapseModal(null)}
 className="w-full py-4 text-ink-soft font-medium uppercase text-sm tracking-[0.06em] hover:text-ink-soft transition-all"
 >
 Continue Tracking
 </button>
 </div>
 </motion.div>
 </div>
 )}
 </AnimatePresence>
 </div>
 );
}
