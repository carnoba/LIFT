"use client";

import { useState, useEffect } from "react";
import { 
  CheckCircle2, 
  Droplets, 
  Smile, 
  Wind, 
  Zap, 
  Dumbbell,
  ShieldAlert,
  Flame,
  Award,
  Lock,
  Sun,
  Moon,
  Apple,
  Eye,
  Heart,
  Snowflake,
  Timer,
  Brain
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { db } from "@/lib/firebase";
import { 
  doc, 
  setDoc, 
  getDoc,
  serverTimestamp, 
  onSnapshot,
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit
} from "firebase/firestore";
import { useSessionStore } from "@/lib/store";

// ===== MASTER QUEST LIBRARY — personalized by scan result =====
const QUEST_LIBRARY = {
  // JAWLINE focus
  jawline: [
    { id: "jaw_gum", name: "Mastic Gum: 15 min Chewing", icon: "smile", focus: "Jawline", xp: 20 },
    { id: "jaw_mew", name: "Mewing Practice: 10 mins", icon: "smile", focus: "Jawline", xp: 15 },
    { id: "jaw_clench", name: "Jaw Clenching: 3 Sets x 30s", icon: "dumbbell", focus: "Jawline", xp: 15 },
    { id: "jaw_tongue", name: "Tongue Posture Check: 5 Reminders", icon: "brain", focus: "Jawline", xp: 10 },
  ],
  // SYMMETRY focus
  symmetry: [
    { id: "sym_chew", name: "Chew Evenly: Both Sides", icon: "smile", focus: "Symmetry", xp: 15 },
    { id: "sym_sleep", name: "Sleep on Back Tonight", icon: "moon", focus: "Symmetry", xp: 20 },
    { id: "sym_posture", name: "Posture Check: 5 Times Today", icon: "wind", focus: "Symmetry", xp: 10 },
  ],
  // SKIN focus
  skin: [
    { id: "skin_water", name: "Drink 8 Glasses of Water", icon: "droplets", focus: "Skin", xp: 20 },
    { id: "skin_sunscreen", name: "Apply Sunscreen Before Going Out", icon: "sun", focus: "Skin", xp: 15 },
    { id: "skin_wash", name: "Face Wash: Morning & Night", icon: "droplets", focus: "Skin", xp: 10 },
    { id: "skin_sugar", name: "Zero Sugar Today", icon: "apple", focus: "Skin", xp: 25 },
  ],
  // DEFINITION / DE-BLOAT focus
  definition: [
    { id: "def_cold", name: "Cold Water Face Splash: 3 Times", icon: "snowflake", focus: "Definition", xp: 15 },
    { id: "def_cardio", name: "20 Min Cardio Session", icon: "heart", focus: "Definition", xp: 30 },
    { id: "def_sodium", name: "Low Sodium Diet Today", icon: "apple", focus: "Definition", xp: 20 },
    { id: "def_sleep", name: "Sleep 7+ Hours Tonight", icon: "moon", focus: "Definition", xp: 20 },
  ],
  // GENERAL wellness
  general: [
    { id: "gen_water", name: "7 Glasses of Water", icon: "droplets", focus: "Hydration", xp: 15 },
    { id: "gen_posture", name: "Posture Correction Check", icon: "wind", focus: "Posture", xp: 10 },
    { id: "gen_eye", name: "5 Min Eye Rest (20-20-20 Rule)", icon: "eye", focus: "Wellness", xp: 10 },
    { id: "gen_walk", name: "30 Min Walk Outside", icon: "timer", focus: "Fitness", xp: 20 },
  ]
};

const ICON_MAP = {
  smile: <Smile className="w-5 h-5" />,
  droplets: <Droplets className="w-5 h-5" />,
  wind: <Wind className="w-5 h-5" />,
  dumbbell: <Dumbbell className="w-5 h-5" />,
  sun: <Sun className="w-5 h-5" />,
  moon: <Moon className="w-5 h-5" />,
  apple: <Apple className="w-5 h-5" />,
  eye: <Eye className="w-5 h-5" />,
  heart: <Heart className="w-5 h-5" />,
  snowflake: <Snowflake className="w-5 h-5" />,
  timer: <Timer className="w-5 h-5" />,
  brain: <Brain className="w-5 h-5" />,
};

function getIconColor(focus) {
  const colors = {
    Jawline: "text-indigo-400",
    Symmetry: "text-violet-400",
    Skin: "text-emerald-400",
    Definition: "text-cyan-400",
    Hydration: "text-blue-400",
    Posture: "text-orange-400",
    Wellness: "text-rose-400",
    Fitness: "text-amber-400",
  };
  return colors[focus] || "text-slate-400";
}

// ===== PERSONALIZED QUEST GENERATOR =====
function generatePersonalizedQuests(latestScan) {
  const quests = [];
  
  if (!latestScan || !latestScan.analysis) {
    // No scan — give general quests
    quests.push(...QUEST_LIBRARY.general);
    quests.push(QUEST_LIBRARY.jawline[0], QUEST_LIBRARY.skin[0], QUEST_LIBRARY.definition[1]);
    return quests.slice(0, 6);
  }

  const analysis = latestScan.analysis;
  const metrics = analysis.metrics || {};
  const growthAreas = analysis.aesthetic_profile?.growth_areas || [];

  // Prioritize growth areas
  const needsJawline = metrics.feature_definition === "Soft" || growthAreas.some(g => g.toLowerCase().includes("jawline"));
  const needsSymmetry = metrics.symmetry_balance === "Developing" || growthAreas.some(g => g.toLowerCase().includes("symmetry") || g.toLowerCase().includes("muscle tone"));
  const needsDefinition = metrics.overall_harmony !== "Balanced" || growthAreas.some(g => g.toLowerCase().includes("proportion") || g.toLowerCase().includes("de-bloat"));

  // Add 2 quests per weakness detected
  if (needsJawline) {
    quests.push(QUEST_LIBRARY.jawline[0], QUEST_LIBRARY.jawline[1]);
  }
  if (needsSymmetry) {
    quests.push(QUEST_LIBRARY.symmetry[0], QUEST_LIBRARY.symmetry[1]);
  }
  if (needsDefinition) {
    quests.push(QUEST_LIBRARY.definition[0], QUEST_LIBRARY.definition[1]);
  }

  // Always add basic skin + hydration
  quests.push(QUEST_LIBRARY.skin[0]); // Water
  quests.push(QUEST_LIBRARY.skin[2]); // Face wash

  // Fill up to 8 quests with general ones
  const existingIds = new Set(quests.map(q => q.id));
  for (const q of [...QUEST_LIBRARY.general, ...QUEST_LIBRARY.jawline, ...QUEST_LIBRARY.definition]) {
    if (quests.length >= 8) break;
    if (!existingIds.has(q.id)) {
      quests.push(q);
      existingIds.add(q.id);
    }
  }

  return quests.slice(0, 8);
}

export default function ChallengeZone() {
  const { user } = useSessionStore();
  const [quests, setQuests] = useState([]);
  const [questStatus, setQuestStatus] = useState({});
  const [streak, setStreak] = useState(0);
  const [totalXP, setTotalXP] = useState(0);
  const [lastCompletedDate, setLastCompletedDate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showCelebration, setShowCelebration] = useState(false);

  // ===== REALTIME FIREBASE SYNC =====
  useEffect(() => {
    if (!user) return;

    const challengeRef = doc(db, `users/${user.uid}/challenges`, 'daily');
    
    const unsub = onSnapshot(challengeRef, async (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const lastUpdated = data.lastUpdated?.toDate ? data.lastUpdated.toDate() : new Date();
        const now = new Date();
        
        // NEW DAY DETECTED — regenerate from latest scan
        if (lastUpdated.toDateString() !== now.toDateString()) {
          await handleNewDayReset(data);
        } else {
          // Restore today's quests from Firebase
          setQuests(data.quests || []);
          setQuestStatus(data.status || {});
          setStreak(data.streak || 0);
          setTotalXP(data.totalXP || 0);
          setLastCompletedDate(data.lastCompletedDate || null);
        }
      } else {
        // FIRST TIME — generate quests from latest scan
        await initFromScan();
      }
      setLoading(false);
    }, (err) => {
      console.error("Quest sync error:", err);
      setLoading(false);
    });

    return () => unsub();
  }, [user]);

  // ===== FETCH LATEST SCAN & GENERATE QUESTS =====
  const initFromScan = async () => {
    try {
      // Get user's latest scan
      const scansQ = query(
        collection(db, "scans"), 
        where("userId", "==", user.uid)
      );
      const scanSnap = await getDocs(scansQ);
      let latestScan = null;
      
      if (!scanSnap.empty) {
        const allScans = scanSnap.docs.map(d => ({
          ...d.data(),
          _sort: d.data().timestamp?.toDate ? d.data().timestamp.toDate().getTime() : d.data().timestamp || 0
        }));
        allScans.sort((a, b) => b._sort - a._sort);
        latestScan = allScans[0];
      }

      const personalQuests = generatePersonalizedQuests(latestScan);
      const initialStatus = {};
      personalQuests.forEach(q => { initialStatus[q.id] = false; });

      const challengeRef = doc(db, `users/${user.uid}/challenges`, 'daily');
      await setDoc(challengeRef, {
        quests: personalQuests,
        status: initialStatus,
        streak: 0,
        totalXP: 0,
        lastUpdated: serverTimestamp(),
        lastCompletedDate: null,
        scanSource: latestScan?.analysis?.aesthetic_match || "none"
      });
    } catch (e) {
      console.error("Init from scan error:", e);
    }
  };

  const handleNewDayReset = async (data) => {
    try {
      const challengeRef = doc(db, `users/${user.uid}/challenges`, 'daily');
      let newStreak = data.streak || 0;
      
      const lastCompleted = data.lastCompletedDate;
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      if (lastCompleted !== yesterdayStr && lastCompleted !== new Date().toISOString().split('T')[0]) {
        newStreak = 0;
      }

      // Fetch latest scan for fresh personalization
      const scansQ = query(collection(db, "scans"), where("userId", "==", user.uid));
      const scanSnap = await getDocs(scansQ);
      let latestScan = null;
      if (!scanSnap.empty) {
        const allScans = scanSnap.docs.map(d => ({
          ...d.data(),
          _sort: d.data().timestamp?.toDate ? d.data().timestamp.toDate().getTime() : d.data().timestamp || 0
        }));
        allScans.sort((a, b) => b._sort - a._sort);
        latestScan = allScans[0];
      }

      const personalQuests = generatePersonalizedQuests(latestScan);
      const resetStatus = {};
      personalQuests.forEach(q => { resetStatus[q.id] = false; });

      await setDoc(challengeRef, {
        quests: personalQuests,
        status: resetStatus,
        streak: newStreak,
        totalXP: data.totalXP || 0,
        lastUpdated: serverTimestamp(),
        lastCompletedDate: null,
        scanSource: latestScan?.analysis?.aesthetic_match || "none"
      });
    } catch (e) {
      console.error("Day reset error:", e);
    }
  };

  const handleToggle = async (questId) => {
    const todayStr = new Date().toISOString().split('T')[0];
    if (lastCompletedDate === todayStr) return;

    const newStatus = { ...questStatus, [questId]: !questStatus[questId] };
    setQuestStatus(newStatus);
    
    const toggled = quests.find(q => q.id === questId);
    const xpDelta = toggled && !questStatus[questId] ? toggled.xp : -(toggled?.xp || 0);
    const newXP = Math.max(0, totalXP + xpDelta);
    setTotalXP(newXP);

    const allDone = quests.length > 0 && quests.every(q => newStatus[q.id]);
    
    let updatePayload = {
      status: newStatus,
      totalXP: newXP,
      lastUpdated: serverTimestamp()
    };

    if (allDone && lastCompletedDate !== todayStr) {
      const newStreak = streak + 1;
      updatePayload.streak = newStreak;
      updatePayload.lastCompletedDate = todayStr;
      
      setStreak(newStreak);
      setLastCompletedDate(todayStr);
      triggerConfetti();
      setShowCelebration(true);
      setTimeout(() => setShowCelebration(false), 5000);
    }

    try {
      const challengeRef = doc(db, `users/${user.uid}/challenges`, 'daily');
      await setDoc(challengeRef, updatePayload, { merge: true });
    } catch (err) {
       console.error("Quest update error:", err);
    }
  };

  const triggerConfetti = async () => {
    try {
      const confetti = (await import("canvas-confetti")).default;
      confetti({
        particleCount: 200,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#4f46e5', '#10b981', '#ffffff', '#ccff00']
      });
    } catch (err) {}
  };

  const doneCount = quests.filter(q => questStatus[q.id]).length;
  const progress = quests.length > 0 ? (doneCount / quests.length) * 100 : 0;
  const isCompletedToday = lastCompletedDate === new Date().toISOString().split('T')[0];

  if (loading) return (
    <div className="p-20 text-center animate-pulse text-slate-300 font-black uppercase tracking-widest italic">
      Generating Your Quests...
    </div>
  );

  return (
    <div className="w-full relative py-8">
      <div className="absolute inset-0 bg-emerald-50/10 blur-[100px] -z-10" />

      <div className={`bg-white border rounded-[56px] p-8 md:p-12 shadow-2xl transition-all duration-700 overflow-hidden relative ${
        isCompletedToday ? "border-emerald-500 shadow-emerald-100" : "border-slate-100 shadow-indigo-100"
      }`}>
        {/* Progress Bar */}
        <div className="absolute top-0 inset-x-0 h-1 bg-slate-50" />
        <div 
          className={`absolute top-0 left-0 h-1 transition-all duration-1000 ${isCompletedToday ? 'bg-emerald-500' : 'bg-indigo-600'}`} 
          style={{ width: `${progress}%` }} 
        />

        {/* Streak + XP Badges */}
        <div className="absolute top-8 right-8 flex items-center gap-4 z-10">
          <div className="flex flex-col items-center gap-1">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg transition-all ${
              totalXP > 0 ? 'bg-indigo-50 text-indigo-600 shadow-indigo-100' : 'bg-slate-50 text-slate-300'
            }`}>
               <Zap className="w-5 h-5 fill-current" />
            </div>
            <span className="text-[9px] font-black italic tracking-tighter uppercase">{totalXP} XP</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg transition-all ${
              streak > 0 ? 'bg-orange-50 text-orange-500 shadow-orange-100' : 'bg-slate-50 text-slate-300'
            }`}>
               <Flame className={`w-5 h-5 ${streak > 0 ? 'fill-current animate-pulse' : ''}`} />
            </div>
            <span className="text-[9px] font-black italic tracking-tighter uppercase">{streak} Day</span>
          </div>
        </div>

        {/* Header */}
        <div className="flex flex-col items-center gap-2 mb-8 mt-4 md:mt-0">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${
            isCompletedToday ? 'bg-emerald-50 text-emerald-600' : 'bg-indigo-50 text-indigo-600'
          }`}>
            <Zap className="w-6 h-6 fill-current" />
          </div>
          <h2 className="text-4xl font-black italic uppercase tracking-tighter text-slate-900 leading-none">
            {isCompletedToday ? "All Quests Done!" : "Your Daily Quests"}
          </h2>
          <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.3em] italic">
            {isCompletedToday ? "Come back tomorrow for new personalized quests" : `${quests.length} quests based on your latest scan`}
          </p>
        </div>

        {/* Progress Display */}
        <div className="w-full max-w-3xl mx-auto mb-12 space-y-3">
          <div className="flex justify-between items-center px-1">
             <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Quest Progress</span>
             <span className={`text-[10px] font-black uppercase italic ${isCompletedToday ? 'text-emerald-600' : 'text-indigo-600'}`}>
               {isCompletedToday ? "100% Complete" : `${doneCount}/${quests.length} Done`}
             </span>
          </div>
          <div className="h-8 bg-slate-50 rounded-3xl border border-slate-100 p-1.5 relative overflow-hidden shadow-inner">
             <motion.div 
               initial={{ width: 0 }}
               animate={{ width: `${progress}%` }}
               transition={{ type: "spring", stiffness: 50, damping: 20 }}
               className={`h-full rounded-2xl relative ${isCompletedToday ? 'bg-emerald-500 shadow-glow shadow-emerald-500/40' : 'bg-indigo-600 shadow-glow shadow-indigo-500/40'}`}
             >
                <div className="absolute inset-0 bg-white/20 animate-pulse" />
             </motion.div>
          </div>
          {isCompletedToday && (
            <p className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.4em] text-center pt-4 italic">
              Peak Status Secured · All XP Earned
            </p>
          )}
        </div>

        {/* ===== QUEST GRID ===== */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full relative">
          {quests.map((quest) => {
            const isDone = questStatus[quest.id];
            return (
              <motion.button
                whileHover={!isCompletedToday ? { y: -4 } : {}}
                whileTap={!isCompletedToday ? { scale: 0.96 } : {}}
                key={quest.id}
                disabled={isCompletedToday}
                onClick={() => handleToggle(quest.id)}
                className={`p-6 rounded-[32px] border transition-all flex flex-col items-center text-center gap-3 group relative ${
                  isDone 
                    ? "bg-emerald-600 border-emerald-600 shadow-xl shadow-emerald-200 text-white" 
                    : "bg-white border-slate-100 text-slate-900 hover:border-emerald-200 hover:shadow-lg"
                } ${isCompletedToday ? "cursor-default" : ""}`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  isDone ? "bg-white/20 shadow-inner text-white" : `bg-slate-50 group-hover:bg-emerald-50 ${getIconColor(quest.focus)}`
                }`}>
                  {isDone ? <CheckCircle2 className="w-5 h-5 text-white" /> : ICON_MAP[quest.icon] || <Zap className="w-5 h-5" />}
                </div>
                <span className={`text-[11px] font-black uppercase tracking-tight italic leading-tight ${
                  isDone ? "text-white" : "text-slate-900"
                }`}>
                  {quest.name}
                </span>
                <div className="flex items-center gap-3">
                  <span className={`py-1 px-3 rounded-full text-[8px] font-black uppercase tracking-widest ${
                    isDone ? "bg-white/20 text-white" : "bg-slate-50 text-slate-400"
                  }`}>
                    {isDone ? "Done ✓" : quest.focus}
                  </span>
                  <span className={`text-[8px] font-black italic ${isDone ? "text-white/60" : "text-indigo-400"}`}>
                    +{quest.xp}xp
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Celebration Overlay */}
        <AnimatePresence>
          {showCelebration && (
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 1.2, opacity: 0 }}
              className="absolute inset-0 z-20 bg-emerald-600 flex flex-col items-center justify-center text-white p-12 rounded-[56px]"
            >
               <Award className="w-24 h-24 mb-6 animate-bounce" />
               <h3 className="text-6xl font-black italic uppercase tracking-tighter mb-4 leading-none text-center">All Quests<br />Complete!</h3>
               <p className="text-white/80 font-black uppercase tracking-widest text-xs italic">{streak} Day Streak · {totalXP} XP Earned</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dev Reset */}
        <div className="mt-12 flex justify-center opacity-20 hover:opacity-100 transition-opacity">
          <button 
            onClick={async () => {
              const challengeRef = doc(db, `users/${user.uid}/challenges`, 'daily');
              await initFromScan();
            }}
            className="text-[8px] font-black uppercase tracking-[0.4em] text-slate-400 hover:text-red-500 transition-colors flex items-center gap-2"
          >
            <ShieldAlert className="w-3 h-3" />
            Regenerate Quests from Latest Scan
          </button>
        </div>
      </div>
    </div>
  );
}
