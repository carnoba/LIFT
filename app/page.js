"use client";

import { useState, useEffect } from "react";
import { onAuthStateChanged, signInWithPopup, setPersistence, browserLocalPersistence } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, collection, addDoc, query, where, orderBy, getDocs, deleteDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useSessionStore, useUIStore, useCoachStore } from "@/lib/store";
import { motion } from "framer-motion";
import { Flame, Zap, ChevronRight, Bot } from "lucide-react";
import Link from "next/link";

import Navbar from "@/components/navbar";
import Background from "@/components/background";
import ParticleCanvas from "@/components/particle-canvas";
import IntroOverlay from "@/components/intro-overlay";
import Hero from "@/components/home/hero";
import UploadModal from "@/components/home/upload-modal";
import ResultsView from "@/components/home/results-view";
import GalleryView from "@/components/home/gallery-view";
import FAQ from "@/components/home/faq";
import AuthModal from "@/components/auth-modal";
import FaceBotChat from "@/components/gamification/face-bot-chat";

export default function Home() {
  const { setUser, setStatus, user, status } = useSessionStore();
  const { galleryOpen, setGalleryOpen } = useUIStore();
  const { coachContext } = useCoachStore();
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [currentImage, setCurrentImage] = useState(null);
  const [error, setError] = useState(null);
  const [introVisible, setIntroVisible] = useState(true);
  const [scans, setScans] = useState([]);
  const [saving, setSaving] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  // Hide intro after animation
  useEffect(() => {
    const timer = setTimeout(() => setIntroVisible(false), 3000);
    return () => clearTimeout(timer);
  }, []);

  // Simplified Auth Observer with 'Loop Kill' Timeout
  useEffect(() => {
    let isMounted = true;

    setPersistence(auth, browserLocalPersistence).catch(console.error);

    const loopKill = setTimeout(() => {
      if (isMounted && !authReady) {
        setAuthReady(true);
      }
    }, 5000);

    const unsub = onAuthStateChanged(auth, (u) => {
      if (!isMounted) return;
      
      if (u) {
        setUser(u);
        setStatus("authenticated");
        ensureUserDoc(u);
        fetchScans(u.uid);
      } else {
        setUser(null);
        setStatus("unauthenticated");
        setScans([]);
      }
      
      clearTimeout(loopKill);
      setAuthReady(true);
    });

    return () => {
      isMounted = false;
      unsub();
      clearTimeout(loopKill);
    };
  }, []);

  async function fetchScans(uid) {
    try {
      if (uid) {
        const q = query(collection(db, "scans"), where("userId", "==", uid));
        const snap = await getDocs(q);
        const fbScans = snap.docs.map(doc => ({ 
          id: doc.id, 
          ...doc.data(),
          _sortDate: doc.data().timestamp?.toDate ? doc.data().timestamp.toDate().getTime() : doc.data().timestamp || Date.now()
        }));
        fbScans.sort((a, b) => b._sortDate - a._sortDate);
        setScans(fbScans);
      }
    } catch (e) {
      console.error("Fetch scans error:", e);
    }
  }

  const handleDeleteScan = async (scan) => {
    try {
      if (scan.id) {
        await deleteDoc(doc(db, "scans", scan.id));
      }
      setScans(prev => prev.filter(s => s.id !== scan.id));
    } catch (e) {
      console.error("Delete error:", e);
    }
  };

  async function ensureUserDoc(u) {
    try {
      const uref = doc(db, "users", u.uid);
      const snap = await getDoc(uref);
      if (!snap.exists()) {
        await setDoc(uref, {
          email: u.email,
          name: u.displayName,
          createdAt: serverTimestamp(),
          totalScans: 0,
        });
      }
    } catch (e) {
      console.error(e);
    }
  }

  const handleUpload = async (imageData) => {
    setCurrentImage(imageData);
    setResult(null);
    setError(null);
    setAnalyzing(true);
    setGalleryOpen(false);

    try {
      // 1. Compression Utility
      const compressImage = async (base64) => {
        return new Promise((resolve) => {
          const img = new Image();
          img.src = base64;
          img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 400;
            canvas.height = 400;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, 400, 400);
            resolve(canvas.toDataURL('image/jpeg', 0.5));
          };
        });
      };

      const compressedData = await compressImage(imageData);
      const { analyzeFaceLocally } = await import("@/lib/vision");
      const img = new Image();
      img.src = compressedData;
      await new Promise((resolve, reject) => { 
        img.onload = async () => {
          try {
            if ('decode' in img) await img.decode();
            resolve();
          } catch (e) { resolve(); } // Fallback if decode fails
        };
        img.onerror = reject;
      });

      // Fetch Active Habit Context for Smart Tips
      let activeHabit = null;
      if (user) {
        const hSnap = await getDocs(query(collection(db, `users/${user.uid}/habits`), where("status", "==", "Active")));
        if (!hSnap.empty) activeHabit = hSnap.docs[0].data();
      }

      const localAnalysis = await analyzeFaceLocally(img, activeHabit);

      // 2. Call AI API for deeper insights
      let analysis = localAnalysis;
      try {
        const aiRes = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            image: compressedData, 
            landmarks: {
               jawline: localAnalysis.jawline,
               symmetry: localAnalysis.symmetry,
               proportions: localAnalysis.eyes
            } 
          })
        });

        if (aiRes.ok) {
          const aiData = await aiRes.json();
          if (aiData.analysis) {
            analysis = { ...localAnalysis, ...aiData.analysis, aiPowered: true };
          }
        }
      } catch (aiErr) {
        console.error("AI API Error:", aiErr);
      }

      setResult(analysis);
      
      const timestamp = Date.now();
      const newScan = {
        userId: user?.uid || 'guest',
        image: compressedData,
        analysis: analysis,
        timestamp: timestamp,
        _sortDate: timestamp
      };

      if (user) {
        setSaving(true);
        const docRef = await addDoc(collection(db, "scans"), { ...newScan, timestamp: serverTimestamp() });
        setScans(prev => [{ ...newScan, id: docRef.id }, ...prev]);
        
        const uref = doc(db, "users", user.uid);
        const userSnap = await getDoc(uref);
        if (userSnap.exists()) {
          await updateDoc(uref, { totalScans: (userSnap.data()?.totalScans || 0) + 1 });
        }
        setSaving(false);
      } else {
        setScans(prev => [newScan, ...prev]);
      }
    } catch (e) {
      console.error("handleUpload error:", e);
      setError(e.message);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <main className="relative min-h-screen selection:bg-indigo-500 selection:text-white">
      {introVisible && <IntroOverlay />}
      <Background />
      <ParticleCanvas />
      <Navbar />

      <div className="pt-24 md:pt-28 pb-safe relative z-10 w-full flex flex-col items-center px-4 md:px-8 overflow-x-hidden max-w-full">
        {!authReady ? (
          <div className="flex flex-col items-center justify-center min-h-[60vh]">
            <div className="w-16 h-16 relative">
              <div className="absolute inset-0 border-4 border-indigo-100 rounded-full" />
              <div className="absolute inset-0 border-4 border-t-indigo-500 rounded-full animate-spin" />
            </div>
            <p className="mt-8 text-slate-400 text-xs font-black uppercase tracking-[0.3em] animate-pulse">
              Authenticating Evolution...
            </p>
          </div>
        ) : galleryOpen ? (
          <GalleryView 
            scans={scans} 
            onBack={() => setGalleryOpen(false)} 
            onSelectScan={(s) => {
              setResult(s.analysis);
              setCurrentImage(s.image);
              setGalleryOpen(false);
            }}
            onDeleteScan={handleDeleteScan}
          />
        ) : (
          <div className="w-full flex flex-col items-center">
            {!result && !analyzing ? (
              <div className="flex flex-col items-center w-full max-w-[1400px] mx-auto px-4 mt-8">
                {/* 1. HERO (ALWAYS TOP ACCORDING TO USER) */}
                <Hero />

                {/* 2. EVOLUTION HUB (FOLLOWS HERO FOR LOGGED IN USERS) */}
                {user && (
                   <motion.div
                     initial={{ opacity: 0, y: 30 }}
                     animate={{ opacity: 1, y: 0 }}
                     className="w-full space-y-20 mt-32 mb-20"
                   >
                     <div className="flex flex-col items-center gap-4 mb-10">
                        <span className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.5em] italic">Evolution Mission Control</span>
                        <div className="h-px w-20 bg-gradient-to-r from-transparent via-indigo-500 to-transparent" />
                     </div>

                     {/* OVERSIZED EVOLUTION HUB */}
                     <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 w-full">
                        {/* Cards as before */}
                        <Link href="/coach" className="group relative p-8 md:p-12 rounded-[32px] md:rounded-[56px] bg-slate-900 shadow-[0_30px_80px_-20px_rgba(79,70,229,0.3)] md:shadow-[0_40px_100px_-20px_rgba(79,70,229,0.3)] overflow-hidden transition-all hover:-translate-y-2 hover:shadow-indigo-500/40 touch-manipulation">
                           <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/20 rounded-full blur-[80px] -mr-32 -mt-32 group-hover:bg-indigo-500/40 transition-all duration-700" />
                           <div className="relative z-10 space-y-8">
                              <div className="w-20 h-20 rounded-[32px] bg-indigo-500 flex items-center justify-center text-white shadow-2xl shadow-indigo-500/50 group-hover:rotate-12 transition-transform duration-500">
                                 <Bot className="w-10 h-10" />
                              </div>
                              <div className="space-y-2">
                                 <span className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.5em] block italic">Neural Evolution V2</span>
                                 <h3 className="text-4xl font-black text-white italic uppercase tracking-tighter leading-none">Neural<br />Coach</h3>
                              </div>
                              <div className="flex items-center gap-3 pt-6 border-t border-white/10">
                                 <span className="text-[10px] font-black text-white uppercase tracking-widest italic">Enter Hub</span>
                                 <ChevronRight className="w-4 h-4 text-indigo-500 group-hover:translate-x-2 transition-transform" />
                              </div>
                           </div>
                        </Link>

                        <Link href="/habits" className="group relative p-8 md:p-12 rounded-[32px] md:rounded-[56px] bg-white border border-slate-100 shadow-[0_30px_80px_-20px_rgba(249,115,22,0.15)] md:shadow-[0_40px_100px_-20px_rgba(249,115,22,0.15)] overflow-hidden transition-all hover:-translate-y-2 hover:shadow-orange-200 touch-manipulation">
                           <div className="absolute top-0 right-0 w-64 h-64 bg-orange-500/5 rounded-full blur-[80px] -mr-32 -mt-32 group-hover:bg-orange-500/10 transition-all duration-700" />
                           <div className="relative z-10 space-y-8">
                              <div className="w-20 h-20 rounded-[32px] bg-orange-500 flex items-center justify-center text-white shadow-2xl shadow-orange-500/50 group-hover:-rotate-12 transition-transform duration-500">
                                 <Flame className="w-10 h-10" />
                              </div>
                              <div className="space-y-2">
                                 <span className="text-[10px] font-black text-orange-600 uppercase tracking-[0.5em] block italic">Break Constraints</span>
                                 <h3 className="text-4xl font-black text-slate-900 italic uppercase tracking-tighter leading-none">Habit<br />Freedom</h3>
                              </div>
                              <div className="flex items-center gap-3 pt-6 border-t border-slate-100">
                                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest italic">Initiate Quest</span>
                                 <ChevronRight className="w-4 h-4 text-orange-500 group-hover:translate-x-2 transition-transform" />
                              </div>
                           </div>
                        </Link>

                        <Link href="/challenges" className="group relative p-8 md:p-12 rounded-[32px] md:rounded-[56px] bg-white border border-slate-100 shadow-[0_30px_80px_-20px_rgba(16,185,129,0.15)] md:shadow-[0_40px_100px_-20px_rgba(16,185,129,0.15)] overflow-hidden transition-all hover:-translate-y-2 hover:shadow-emerald-200 touch-manipulation">
                           <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-[80px] -mr-32 -mt-32 group-hover:bg-emerald-500/10 transition-all duration-700" />
                           <div className="relative z-10 space-y-8">
                              <div className="w-20 h-20 rounded-[32px] bg-emerald-500 flex items-center justify-center text-white shadow-2xl shadow-emerald-500/50 group-hover:rotate-6 transition-transform duration-500">
                                 <Zap className="w-10 h-10" />
                              </div>
                              <div className="space-y-2">
                                 <span className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.5em] block italic">Daily Protocols</span>
                                 <h3 className="text-4xl font-black text-slate-900 italic uppercase tracking-tighter leading-none">Daily<br />Quests</h3>
                              </div>
                              <div className="flex items-center gap-3 pt-6 border-t border-slate-100">
                                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest italic">Claim Loot</span>
                                 <ChevronRight className="w-4 h-4 text-emerald-500 group-hover:translate-x-2 transition-transform" />
                              </div>
                           </div>
                        </Link>
                     </div>

                      {/* 3. AI COACH (CONDITIONAL BOTTOM LAYER) */}
                     {coachContext && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="pt-12 md:pt-20 w-full max-w-4xl mx-auto"
                        >
                          <div className="mb-6 flex items-center justify-center gap-3">
                             <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-ping" />
                             <span className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.6em] italic text-center">Contextual Session Active</span>
                          </div>
                          <FaceBotChat />
                        </motion.div>
                     )}
                   </motion.div>
                )}
              </div>
            ) : (
              <div className="animate-in fade-in zoom-in-95 duration-700 w-full flex flex-col items-center">
                {analyzing ? (
                  <div className="flex flex-col items-center justify-center min-h-[60vh] w-full">
                    <div className="relative">
                      <div className="w-24 h-24 border-4 border-slate-100 rounded-full" />
                      <div className="absolute inset-0 w-24 h-24 border-4 border-t-indigo-500 border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin" />
                    </div>
                    <h2 className="mt-8 text-3xl font-display text-slate-900 text-center">Reading Landmarks...</h2>
                    <p className="mt-2 text-slate-500 text-sm font-medium text-center">Procssing biometric data locally</p>
                  </div>
                ) : (
                  <ResultsView
                    result={result}
                    image={currentImage}
                    onReset={() => {
                      setResult(null);
                      setCurrentImage(null);
                    }}
                  />
                )}
              </div>
            )}
            
            {error && !analyzing && (
              <div className="w-full max-w-lg mt-6 p-4 bg-orange-50 border border-orange-100 rounded-2xl text-orange-600 text-center text-xs font-bold animate-in slide-in-from-top-2">
                ⚠️ {error}
              </div>
            )}

            {!result && !analyzing && !galleryOpen && <FAQ />}
          </div>
        )}
      </div>

      <UploadModal onUpload={handleUpload} />
      <AuthModal />

      <footer className="relative z-10 py-12 text-center border-t border-slate-100 bg-white/50 backdrop-blur-sm mt-auto">
        <p className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.4em]">
          L1FT EVOLUTION SYSTEM · 2026 EDITION
        </p>
      </footer>
    </main>
  );
}
