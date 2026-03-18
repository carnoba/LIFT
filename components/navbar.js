"use client";

import { useSessionStore, useUIStore } from "@/lib/store";
import { auth } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { LogOut, User, Shield, Flame, Zap, Bot } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function Navbar() {
  const { user } = useSessionStore();
  const [scrolled, setScrolled] = useState(false);
  const setAuthModalOpen = useUIStore((s) => s.setAuthModalOpen);
  const router = useRouter();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const login = () => {
    setAuthModalOpen(true);
  };

  return (
    <motion.nav
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, delay: 2.5 }}
      className={`fixed top-0 inset-x-0 z-50 h-16 flex items-center justify-between px-6 md:px-12 transition-all duration-300 ${
        scrolled
          ? "bg-white/70 backdrop-blur-xl border-b border-slate-100 shadow-sm"
          : "bg-transparent"
      }`}
    >
      {/* Logo */}
      <Link href="/" className="flex items-center gap-2 group">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-md shadow-indigo-200/50 group-hover:scale-110 transition-transform">
          <span className="text-white font-display text-xs">L1</span>
        </div>
        <span className="font-display text-2xl text-slate-900 tracking-tight">L1FT</span>
      </Link>

      {/* Center: Triple Links */}
      <div className="absolute left-1/2 -translate-x-1/2 hidden lg:flex items-center gap-4">
        {user && (
          <>
            <Link
              href="/coach"
              className="group px-6 py-2 rounded-full border border-slate-100 bg-white shadow-sm hover:shadow-md hover:border-indigo-100 transition-all flex items-center gap-2 active:scale-95"
            >
              <div className="w-5 h-5 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                <Bot className="w-3 h-3 fill-current" />
              </div>
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-900 italic">Neural Coach</span>
            </Link>

            <Link
              href="/habits"
              className="group px-6 py-2 rounded-full border border-slate-100 bg-white shadow-sm hover:shadow-md hover:border-orange-100 transition-all flex items-center gap-2 active:scale-95"
            >
              <div className="w-5 h-5 bg-orange-50 rounded-lg flex items-center justify-center text-orange-600 group-hover:bg-orange-600 group-hover:text-white transition-colors">
                <Flame className="w-3 h-3 fill-current" />
              </div>
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-900 italic">Habit Freedom</span>
            </Link>

            <Link
              href="/challenges"
              className="group px-6 py-2 rounded-full border border-slate-100 bg-white shadow-sm hover:shadow-md hover:border-emerald-100 transition-all flex items-center gap-2 active:scale-95"
            >
              <div className="w-5 h-5 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <Zap className="w-3 h-3 fill-current" />
              </div>
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-900 italic">Daily Quests</span>
            </Link>
          </>
        )}
      </div>

      {/* Auth */}
      <div className="flex items-center gap-2 md:gap-4">
        {user ? (
          <>
            {/* Mobile Habit Link */}
            <Link
              href="/habits"
              className="md:hidden px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-tight text-indigo-600 bg-indigo-50"
            >
              Freedom
            </Link>
            
            <button
              onClick={() => {
                router.push('/');
                setTimeout(() => useUIStore.getState().setGalleryOpen(true), 100);
              }}
              className="hidden sm:flex items-center px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-indigo-600 transition-all"
            >
              Gallery
            </button>

            <div className="flex items-center gap-2 pl-2 border-l border-slate-100">
              <div className="w-8 h-8 rounded-full overflow-hidden border border-slate-100 bg-slate-50 flex items-center justify-center">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-4 h-4 text-slate-300" />
                )}
              </div>
              <button 
                onClick={() => signOut(auth)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-300 hover:text-red-500 hover:bg-red-50 transition-all"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          <button
            onClick={login}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest transition-all hover:bg-slate-800 hover:shadow-xl hover:shadow-slate-200 active:scale-95"
          >
            Connect Identity
          </button>
        )}
      </div>
    </motion.nav>
  );
}
