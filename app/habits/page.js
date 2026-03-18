"use client";

import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useSessionStore } from "@/lib/store";
import { useEffect } from "react";
import Navbar from "@/components/navbar";
import Background from "@/components/background";
import ParticleCanvas from "@/components/particle-canvas";
import HabitTracker from "@/components/habits/habit-tracker";
import { checkBadgeEligibility } from "@/lib/gamification-logic";
import { motion } from "framer-motion";

export default function HabitsPage() {
  const { user, setUser, setStatus } = useSessionStore();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u) {
        setUser(u);
        setStatus("authenticated");
        await checkBadgeEligibility(u.uid);
      } else {
        setUser(null);
        setStatus("unauthenticated");
      }
    });
    return () => unsub();
  }, [setUser, setStatus]);

  return (
    <main className="relative min-h-screen selection:bg-indigo-500 selection:text-white bg-[#fafbfe] text-slate-800 antialiased font-default">
      <Background />
      <ParticleCanvas />
      <Navbar />

      <div className="pt-24 md:pt-32 pb-20 relative z-10 w-full flex flex-col items-center px-4 md:px-6 overflow-x-hidden max-w-full">
        <div className="w-full max-w-6xl">
           <motion.div
             initial={{ opacity: 0, y: 20 }}
             animate={{ opacity: 1, y: 0 }}
             transition={{ duration: 0.5 }}
           >
             <HabitTracker />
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
