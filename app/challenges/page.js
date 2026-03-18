"use client";

import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useSessionStore } from "@/lib/store";
import { useEffect } from "react";
import Navbar from "@/components/navbar";
import Background from "@/components/background";
import ParticleCanvas from "@/components/particle-canvas";
import ChallengeZone from "@/components/gamification/challenge-zone";
import { motion } from "framer-motion";
import Link from "next/link";
import { ChevronLeft, Home } from "lucide-react";

export default function ChallengesPage() {
  const { setUser, setStatus } = useSessionStore();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) {
        setUser(u);
        setStatus("authenticated");
      } else {
        setUser(null);
        setStatus("unauthenticated");
      }
    });
    return () => unsub();
  }, [setUser, setStatus]);

  return (
    <main className="relative min-h-screen selection:bg-emerald-500 selection:text-white bg-[#fafbfe] text-slate-800 antialiased font-default">
      {/* Background effects */}
      <Background />
      <ParticleCanvas />

      {/* Navbar */}
      <Navbar />

      {/* Main Content */}
      <div className="pt-24 md:pt-32 pb-20 relative z-10 w-full flex flex-col items-center px-4 md:px-6 overflow-x-hidden max-w-full">
        <div className="w-full max-w-5xl">

          {/* Back Home Button (Pro Header) */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="flex flex-col gap-1 items-start">
               <Link 
                 href="/" 
                 className="flex items-center gap-2 group text-[10px] font-black uppercase tracking-[0.4em] text-slate-400 hover:text-indigo-600 transition-colors mb-4"
               >
                 <ChevronLeft className="w-3 h-3 group-hover:-translate-x-1 transition-transform" />
                 Back to Lab
               </Link>
               <div className="flex items-center gap-3">
                 <div className="w-1.5 h-10 bg-emerald-500 rounded-full" />
                 <h2 className="text-5xl font-black italic uppercase tracking-tighter text-slate-900 leading-none">Daily Quests</h2>
               </div>
            </div>
            
            {/* Daily Quote Banner */}
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-right hidden md:block"
            >
              <p className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.5em] italic leading-tight">
                "Consistency is the currency<br />of physical evolution."
              </p>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
          >
            <ChallengeZone />
          </motion.div>
        </div>
      </div>

      <footer className="relative z-10 py-20 text-center mt-auto">
        <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.6em] italic">
          L1FT Evolution System · Protocol 2026
        </p>
      </footer>
    </main>
  );
}
