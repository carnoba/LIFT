"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ArrowLeft, 
  Bot, 
  History, 
  Zap, 
  Shield, 
  ChevronRight, 
  Activity,
  User,
  Image as ImageIcon,
  Flame,
  Target
} from "lucide-react";
import Link from "next/link";
import { useSessionStore, useCoachStore } from "@/lib/store";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, orderBy } from "firebase/firestore";
import FaceBotChat from "@/components/gamification/face-bot-chat";
import Background from "@/components/background";

export default function CoachPage() {
  const { user } = useSessionStore();
  const { setCoachContext } = useCoachStore();
  const [scans, setScans] = useState([]);
  const [selectedScan, setSelectedScan] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetchScans();
  }, [user]);

  const fetchScans = async () => {
    try {
      const q = query(
        collection(db, "scans"), 
        where("userId", "==", user.uid)
      );
      const snap = await getDocs(q);
      const sList = snap.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        _sortDate: doc.data().timestamp?.toDate ? doc.data().timestamp.toDate().getTime() : doc.data().timestamp || Date.now()
      }));
      
      // Sort in frontend to avoid index requirement
      sList.sort((a, b) => b._sortDate - a._sortDate);
      
      setScans(sList);
      if (sList.length > 0) setSelectedScan(sList[0]);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const sendScanToCoach = (scan) => {
    setSelectedScan(scan);
    setCoachContext({ reason: 'aesthetic_optimization', data: scan.analysis });
    // This will trigger the bot's context-aware greeting/logic via store
  };

  if (!user) return null;

  return (
    <main className="relative min-h-screen bg-white selection:bg-indigo-500 selection:text-white pb-20 overflow-x-hidden">
      <Background />
      
      <div className="max-w-[1400px] mx-auto px-6 pt-28">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-center md:items-end justify-between gap-8 mb-16">
           <div className="space-y-4">
              <Link 
                href="/"
                className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-indigo-600 transition-all group"
              >
                <ArrowLeft className="w-3 h-3 group-hover:-translate-x-1 transition-transform" />
                Return To Lab
              </Link>
              <div className="space-y-1">
                <span className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.4em] block">Neural Evolution Core</span>
                <h1 className="text-5xl md:text-7xl font-black italic tracking-tighter text-slate-900 uppercase leading-[0.8]">
                  Evolution<br />Coach.
                </h1>
              </div>
           </div>

           <div className="flex items-center gap-6">
              <Link href="/habits" className="p-8 rounded-[40px] bg-white border border-slate-100 flex flex-col items-center justify-center gap-3 group hover:shadow-2xl hover:shadow-orange-100 transition-all active:scale-95 shadow-sm min-w-[140px]">
                 <div className="w-12 h-12 bg-orange-50 rounded-2xl flex items-center justify-center text-orange-600 group-hover:bg-orange-600 group-hover:text-white transition-all shadow-lg shadow-orange-100 group-hover:-rotate-12">
                    <Flame className="w-6 h-6" />
                 </div>
                 <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 group-hover:text-slate-900 transition-colors italic">Habits</span>
              </Link>
              <Link href="/challenges" className="p-8 rounded-[40px] bg-white border border-slate-100 flex flex-col items-center justify-center gap-3 group hover:shadow-2xl hover:shadow-emerald-100 transition-all active:scale-95 shadow-sm min-w-[140px]">
                 <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-all shadow-lg shadow-emerald-100 group-hover:rotate-12">
                    <Zap className="w-6 h-6" />
                 </div>
                 <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 group-hover:text-slate-900 transition-colors italic">Quests</span>
              </Link>
           </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Context Selection (Scans) */}
          <div className="lg:col-span-4 space-y-8">
             <div className="bg-slate-50 rounded-[48px] p-8 border border-slate-100 h-fit">
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-3">
                    <History className="w-5 h-5 text-slate-400" />
                    <h3 className="text-sm font-black italic uppercase tracking-widest text-slate-900">Evaluation Sync</h3>
                  </div>
                  <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">{scans.length} Scans</span>
                </div>

                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                   {loading ? (
                     [1,2,3].map(i => <div key={i} className="h-20 bg-white/50 animate-pulse rounded-3xl" />)
                   ) : scans.length === 0 ? (
                     <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest text-center py-10 italic">No biometric data found</p>
                   ) : (
                     scans.map((scan) => (
                       <button
                         key={scan.id}
                         onClick={() => sendScanToCoach(scan)}
                         className={`w-full p-4 rounded-3xl flex items-center gap-4 transition-all border-2 ${
                           selectedScan?.id === scan.id 
                            ? 'bg-white border-indigo-500 shadow-xl shadow-indigo-50' 
                            : 'bg-white border-transparent hover:border-slate-200'
                         }`}
                       >
                          <div className="w-12 h-12 rounded-xl bg-slate-100 overflow-hidden relative shrink-0">
                             <img src={scan.image} className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all" />
                          </div>
                          <div className="flex flex-col items-start leading-tight">
                             <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest italic mb-1">
                                {new Date(scan.timestamp?.toDate ? scan.timestamp.toDate() : scan.timestamp).toLocaleDateString()}
                             </span>
                             <h4 className="text-[11px] font-black text-slate-900 uppercase italic">
                                {scan.analysis?.aesthetic_match || "Maverick"} Profile
                             </h4>
                          </div>
                          <ChevronRight className={`ml-auto w-4 h-4 ${selectedScan?.id === scan.id ? 'text-indigo-600' : 'text-slate-200'}`} />
                       </button>
                     ))
                   )}
                </div>
             </div>

             {selectedScan && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-slate-900 rounded-[48px] p-8 text-white relative overflow-hidden group shadow-2xl shadow-indigo-100"
                >
                   <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/20 rounded-full blur-[60px] -mr-16 -mt-16" />
                   <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.4em] mb-4 italic">Analysis Preview</h4>
                   <div className="grid grid-cols-2 gap-4">
                      <div>
                         <span className="text-[8px] font-black text-white/30 uppercase tracking-widest block mb-1 underline decoration-indigo-500/50 decoration-2">Symmetry</span>
                         <p className="text-xl font-black italic tracking-tighter leading-none">{selectedScan.analysis?.symmetry?.score || "8.2"}D</p>
                      </div>
                      <div>
                         <span className="text-[8px] font-black text-white/30 uppercase tracking-widest block mb-1 underline decoration-[#ccff00]/50 decoration-2">Jawline</span>
                         <p className="text-xl font-black italic tracking-tighter leading-none text-[#ccff00]">{selectedScan.analysis?.jawline?.score || "7.9"}D</p>
                      </div>
                   </div>
                   <p className="mt-6 text-[11px] font-bold text-white/60 italic leading-relaxed">
                      Coach has indexed this {selectedScan.analysis?.aesthetic_match} profile.
                   </p>
                </motion.div>
             )}
          </div>

          {/* Right Column: Persistent AI Coach Chat */}
          <div className="lg:col-span-8">
             <FaceBotChat currentScan={selectedScan} standalone={true} />
          </div>
        </div>
      </div>
    </main>
  );
}
