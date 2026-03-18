"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useSessionStore, MapsToCoach } from "@/lib/store";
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
  serverTimestamp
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
  ChevronLeft as ChevLeft
} from "lucide-react";
import Link from "next/link";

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
        <div key={i} className="flex flex-col items-center bg-white/10 backdrop-blur-sm rounded-xl px-3 py-2 min-w-[52px]">
          <span className="text-2xl md:text-3xl font-black text-white leading-none tabular-nums">{String(t.value).padStart(2, '0')}</span>
          <span className="text-[6px] font-black text-white/30 uppercase tracking-[0.3em] mt-1">{t.label}</span>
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
          className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-900 transition-all active:scale-95"
        >
          <ChevLeft className="w-3.5 h-3.5" />
        </button>
        <div className="text-center">
          <span className="text-sm font-black text-slate-900 italic uppercase tracking-tight">{monthStr}</span>
        </div>
        <button 
          onClick={() => onMonthChange(1)} 
          className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-900 transition-all active:scale-95"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Day Headers */}
      <div className="grid grid-cols-7 gap-1.5">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
          <span key={`h-${i}`} className="text-[8px] font-black text-slate-300 text-center uppercase tracking-widest">{d}</span>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {calendarData.map((d, i) => {
          if (d.type === 'pad') return <div key={`p-${i}`} />;
          
          const colors = {
            clean: 'bg-emerald-500 text-white shadow-sm shadow-emerald-200',
            relapse: 'bg-red-500 text-white shadow-sm shadow-red-200',
            future: 'bg-slate-50 text-slate-200',
            inactive: 'bg-slate-50 text-slate-200'
          };
          
          return (
            <div 
              key={`d-${i}`} 
              className={`h-8 rounded-lg flex items-center justify-center text-[10px] font-black relative transition-all ${colors[d.status]} ${d.isToday ? 'ring-2 ring-indigo-500 ring-offset-1' : ''}`}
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
          <span className="text-lg font-black text-emerald-600 block leading-none">{cleanDays}</span>
          <span className="text-[7px] font-black text-emerald-400 uppercase tracking-widest">Clean Days</span>
        </div>
        <div className="bg-red-50 rounded-xl p-3 text-center border border-red-100">
          <span className="text-lg font-black text-red-500 block leading-none">{relapseDays}</span>
          <span className="text-[7px] font-black text-red-400 uppercase tracking-widest">Setbacks</span>
        </div>
        <div className="bg-indigo-50 rounded-xl p-3 text-center border border-indigo-100">
          <span className="text-lg font-black text-indigo-600 block leading-none">{successRate}%</span>
          <span className="text-[7px] font-black text-indigo-400 uppercase tracking-widest">Success</span>
        </div>
      </div>
    </div>
  );
}

// ===== MAIN TRACKER =====
export default function HabitTracker() {
  const { user } = useSessionStore();
  const router = useRouter();
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newHabitName, setNewHabitName] = useState("");
  const [relapseModal, setRelapseModal] = useState(null);
  const [expandedHabit, setExpandedHabit] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [deleteModal, setDeleteModal] = useState(null);

  // ===== REALTIME FIREBASE SYNC =====
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, `users/${user.uid}/habits`));
    const unsub = onSnapshot(q, (snap) => {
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
          lastStartTime: lastTime,
          currentStreak: calcStreak(data.startDate, data.relapseLog),
          totalClean: calcTotalClean(data.startDate, data.relapseLog),
          totalRelapses: (data.relapseLog || []).length,
          longestStreak: calcLongestStreak(data.startDate, data.relapseLog)
        };
      });
      setHabits(hList);
      setLoading(false);
    });
    return () => unsub();
  }, [user]);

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
    try {
      await addDoc(collection(db, `users/${user.uid}/habits`), {
        habitName: newHabitName,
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
    try {
      const habitRef = doc(db, `users/${user.uid}/habits`, habit.id);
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
    try {
      const { deleteDoc: delDoc } = await import("firebase/firestore");
      await delDoc(doc(db, `users/${user.uid}/habits`, habitId));
      setDeleteModal(null);
    } catch (err) { console.error(err); }
  };

  const handleMonthChange = (dir) => {
    setCalendarMonth(prev => {
      const n = new Date(prev);
      n.setMonth(n.getMonth() + dir);
      return n;
    });
  };

  if (!user) return (
    <div className="flex flex-col items-center justify-center p-20 text-center bg-white rounded-[48px] border border-slate-100 shadow-xl">
      <AlertCircle className="w-12 h-12 text-slate-300 mb-6" />
      <h2 className="text-2xl font-black text-slate-900 italic uppercase tracking-tighter">Sign In Required</h2>
      <p className="text-slate-500 mt-2 font-medium">Please sign in to track your habits.</p>
    </div>
  );

  return (
    <div className="w-full space-y-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-8">
         <div className="space-y-4 text-center md:text-left">
            <Link href="/" className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-indigo-600 transition-all group">
              <ArrowLeft className="w-3 h-3 group-hover:-translate-x-1 transition-transform" />
              Back to Home
            </Link>
            <div className="space-y-1">
              <span className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.4em] block">Break Constraints</span>
              <h1 className="text-5xl md:text-7xl font-black italic tracking-tighter text-slate-900 uppercase leading-[0.8]">
                Habit<br />Freedom
              </h1>
            </div>
            <p className="text-slate-400 text-sm font-medium italic">Track your progress. Build unbreakable discipline.</p>
         </div>
         <button 
           onClick={() => setShowAddModal(true)}
           className="px-8 py-5 rounded-[24px] bg-slate-900 text-white flex items-center justify-center gap-3 font-black italic text-xs uppercase hover:bg-indigo-600 transition-all shadow-2xl shadow-indigo-200 active:scale-95"
         >
           <Plus className="w-4 h-4" />
           New Habit
         </button>
      </div>

      {/* Habit Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
           {[1, 2].map(i => <div key={i} className="h-72 bg-white animate-pulse rounded-[48px] border border-slate-100" />)}
        </div>
      ) : habits.length === 0 ? (
        <div className="p-20 text-center bg-white rounded-[64px] border border-dashed border-slate-200 shadow-sm">
           <Target className="w-12 h-12 text-slate-200 mx-auto mb-6" />
           <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] italic mb-6">No habits tracked yet</p>
           <button 
             onClick={() => setShowAddModal(true)}
             className="text-indigo-600 font-black italic uppercase text-sm underline underline-offset-8 decoration-indigo-200 decoration-4 hover:decoration-indigo-500 transition-all"
           >
             Create Your First Habit
           </button>
        </div>
      ) : (
        <div className="space-y-8">
          {habits.map((habit) => {
            const isExpanded = expandedHabit === habit.id;
            return (
              <motion.div 
                key={habit.id} 
                layout
                className="bg-white border border-slate-100 rounded-[48px] relative overflow-hidden group hover:shadow-2xl hover:shadow-indigo-100/50 transition-all shadow-sm"
              >
                <div className="absolute top-0 right-0 w-40 h-40 bg-indigo-50 rounded-full blur-[80px] -mr-20 -mt-20 opacity-30" />
                
                <div className="p-8 md:p-10">
                  {/* Top Row */}
                  <div className="flex items-start justify-between mb-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center text-indigo-600 shadow-sm group-hover:rotate-12 transition-transform">
                        <Shield className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-2xl md:text-3xl font-black italic text-slate-900 uppercase tracking-tighter leading-none">{habit.habitName}</h3>
                        {habit.startDate && (
                          <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest italic mt-1">
                            Since {new Date(habit.startDate.toDate ? habit.startDate.toDate() : habit.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-100 rounded-full flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                        <span className="text-[8px] font-black text-emerald-600 uppercase italic">Active</span>
                      </div>
                      <button 
                        onClick={() => setDeleteModal(habit)}
                        className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-300 hover:text-red-500 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Live Timer */}
                  <div className="mb-8 p-6 md:p-8 bg-slate-900 rounded-[32px] shadow-xl shadow-slate-200 relative overflow-hidden">
                     <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-[40px] -mr-12 -mt-12" />
                     <div className="relative z-10">
                        <span className="text-[8px] font-black text-white/40 uppercase tracking-[0.5em] block mb-4">Current Streak — Live</span>
                        <LiveTimer lastStartTime={habit.lastStartTime} />
                     </div>
                  </div>

                  {/* Stats Row */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                    <div className="bg-slate-50 rounded-2xl p-4 text-center border border-slate-100">
                      <span className="text-2xl font-black text-slate-900 block leading-none">{habit.currentStreak}</span>
                      <span className="text-[7px] font-black text-slate-400 uppercase tracking-widest mt-1 block">Current Days</span>
                    </div>
                    <div className="bg-indigo-50 rounded-2xl p-4 text-center border border-indigo-100">
                      <span className="text-2xl font-black text-indigo-600 block leading-none">{habit.longestStreak}</span>
                      <span className="text-[7px] font-black text-indigo-400 uppercase tracking-widest mt-1 block">Best Streak</span>
                    </div>
                    <div className="bg-emerald-50 rounded-2xl p-4 text-center border border-emerald-100">
                      <span className="text-2xl font-black text-emerald-600 block leading-none">{habit.totalClean}</span>
                      <span className="text-[7px] font-black text-emerald-400 uppercase tracking-widest mt-1 block">Clean Days</span>
                    </div>
                    <div className="bg-red-50 rounded-2xl p-4 text-center border border-red-100">
                      <span className="text-2xl font-black text-red-500 block leading-none">{habit.totalRelapses}</span>
                      <span className="text-[7px] font-black text-red-400 uppercase tracking-widest mt-1 block">Setbacks</span>
                    </div>
                  </div>

                  {/* Expand/Collapse Calendar */}
                  <button 
                    onClick={() => {
                      setExpandedHabit(isExpanded ? null : habit.id);
                      setCalendarMonth(new Date());
                    }}
                    className="w-full py-3 text-[10px] font-black text-indigo-500 uppercase tracking-widest italic flex items-center justify-center gap-2 hover:text-indigo-700 transition-all"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    {isExpanded ? 'Hide Calendar' : 'View Full Calendar'}
                  </button>

                  {/* Expanded Calendar */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="overflow-hidden"
                      >
                        <div className="pt-6 border-t border-slate-100 mt-4">
                          <FullCalendar 
                            startDate={habit.startDate} 
                            relapseLog={habit.relapseLog || []} 
                            currentMonth={calendarMonth}
                            onMonthChange={handleMonthChange}
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Relapse Button */}
                  <button 
                    onClick={() => handleRelapse(habit)}
                    className="mt-6 w-full py-5 bg-white border-2 border-slate-100 rounded-2xl text-slate-300 font-black italic text-[9px] tracking-widest uppercase hover:bg-red-50 hover:text-red-500 hover:border-red-200 transition-all active:scale-[0.98]"
                  >
                    Report Setback
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* ===== ADD MODAL ===== */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-white/80 backdrop-blur-xl" onClick={() => setShowAddModal(false)} />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="relative z-10 w-full max-w-lg bg-white rounded-[48px] p-8 md:p-12 border border-slate-100 shadow-3xl">
               <button onClick={() => setShowAddModal(false)} className="absolute top-8 right-8 w-10 h-10 bg-slate-50 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-900 transition-all">
                 <CloseIcon className="w-4 h-4" />
               </button>
               <h2 className="text-4xl font-black text-slate-900 italic uppercase tracking-tighter mb-8">New Habit</h2>
               <form onSubmit={handleCreateHabit} className="space-y-8">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-4">What do you want to stop or start?</label>
                    <input 
                      autoFocus type="text"
                      className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-5 text-slate-900 font-black italic text-lg placeholder:text-slate-200 focus:border-indigo-500/50 outline-none transition-all shadow-inner"
                      placeholder="e.g. No Junk Food, No Smoking..."
                      value={newHabitName}
                      onChange={(e) => setNewHabitName(e.target.value)}
                    />
                  </div>
                  <button 
                    type="submit" disabled={!newHabitName.trim()}
                    className="w-full py-5 bg-slate-900 text-white font-black italic uppercase text-sm rounded-2xl shadow-2xl shadow-slate-200 hover:-translate-y-1 transition-all active:scale-95 disabled:opacity-30 disabled:hover:translate-y-0"
                  >
                    Start Tracking
                  </button>
               </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ===== DELETE MODAL (In-App) ===== */}
      <AnimatePresence>
        {deleteModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setDeleteModal(null)} />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="relative z-10 w-full max-w-sm bg-white rounded-3xl p-8 border border-slate-100 shadow-2xl text-center">
              <div className="w-14 h-14 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-5">
                <Trash2 className="w-6 h-6 text-red-500" />
              </div>
              <h4 className="text-lg font-black text-slate-900 italic uppercase tracking-tight mb-2">Delete "{deleteModal.habitName}"?</h4>
              <p className="text-sm text-slate-400 font-medium mb-8">All streak data and history will be permanently lost.</p>
              <div className="flex items-center gap-3">
                <button onClick={() => setDeleteModal(null)} className="flex-1 py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-black uppercase tracking-widest text-slate-500 hover:bg-slate-100 transition-all active:scale-95">Cancel</button>
                <button onClick={() => handleDeleteHabit(deleteModal.id)} className="flex-1 py-3.5 bg-red-500 rounded-xl text-[11px] font-black uppercase tracking-widest text-white hover:bg-red-600 transition-all active:scale-95 shadow-lg shadow-red-100">Delete</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ===== RELAPSE MODAL ===== */}
      <AnimatePresence>
        {relapseModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-950/20 backdrop-blur-3xl" onClick={() => setRelapseModal(null)} />
            <motion.div initial={{ scale: 0.9, opacity: 0, y: 30 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 30 }} className="relative z-10 w-full max-w-lg bg-white rounded-[48px] p-12 text-center shadow-3xl overflow-hidden">
               <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-orange-400 to-red-500" />
               <div className="w-20 h-20 bg-orange-50 rounded-[28px] flex items-center justify-center mx-auto mb-8 shadow-xl shadow-orange-100">
                 <TrendingUp className="w-10 h-10 text-orange-500" />
               </div>
               <h2 className="text-4xl font-black text-slate-900 italic uppercase tracking-tighter mb-4 leading-none">Resets Happen.</h2>
               <p className="text-slate-500 font-medium mb-10 text-base leading-relaxed max-w-[80%] mx-auto">
                 Don't let a setback define you, {user.displayName?.split(' ')[0] || 'Syed'}. Your progress is not lost — every clean day still counts.
               </p>
               <div className="space-y-4">
                  <button 
                    onClick={() => {
                      MapsToCoach('habit_support', { habit: relapseModal.habitName, bestStreak: relapseModal.bestStreak });
                      router.push('/coach');
                    }}
                    className="w-full py-5 bg-slate-900 text-white font-black italic uppercase text-xs tracking-widest rounded-2xl hover:bg-indigo-600 transition-all flex items-center justify-center gap-3 shadow-xl"
                  >
                    Talk to Coach <ChevronRight className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => setRelapseModal(null)}
                    className="w-full py-4 text-slate-300 font-black italic uppercase text-[10px] tracking-widest hover:text-slate-400 transition-all"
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
