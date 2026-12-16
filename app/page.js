"use client";

import { useState, useEffect } from "react";
import { onAuthStateChanged, setPersistence, browserLocalPersistence } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, collection, addDoc, query, where, getDocs, deleteDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useSessionStore, useUIStore } from "@/lib/store";
import { motion } from "framer-motion";
import Link from "next/link";

import Navbar from "@/components/navbar";
import Background from "@/components/background";
import ParticleCanvas from "@/components/particle-canvas";
import IntroOverlay from "@/components/intro-overlay";
import Hero from "@/components/home/hero";
import Showcase from "@/components/home/showcase";
import Privacy from "@/components/home/privacy";
import UploadModal from "@/components/home/upload-modal";
import ResultsView from "@/components/home/results-view";
import GalleryView from "@/components/home/gallery-view";
import FAQ from "@/components/home/faq";
import AuthModal from "@/components/auth-modal";
import SettingsModal from "@/components/settings-modal";
import { readLocal, writeLocal } from "@/lib/local-store";

const GITHUB = "https://github.com/carnoba/L1FT-Rmastered";

export default function Home() {
  const { setUser, setStatus } = useSessionStore();
  const { galleryOpen, setGalleryOpen } = useUIStore();
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [currentImage, setCurrentImage] = useState(null);
  const [error, setError] = useState(null);
  const [introVisible, setIntroVisible] = useState(true);
  const [scans, setScans] = useState([]);
  const [authReady, setAuthReady] = useState(false);
  const [user, setLocalUser] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setIntroVisible(false), 3000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let isMounted = true;
    setPersistence(auth, browserLocalPersistence).catch(console.error);

    const loopKill = setTimeout(() => {
      if (isMounted && !authReady) setAuthReady(true);
    }, 5000);

    const unsub = onAuthStateChanged(auth, (u) => {
      if (!isMounted) return;
      setLocalUser(u);
      if (u) {
        setUser(u);
        setStatus("authenticated");
        ensureUserDoc(u);
        fetchScans(u.uid);
      } else {
        setUser(null);
        setStatus("unauthenticated");
        setScans(readLocal("scans", []));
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
        const fbScans = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
          _sortDate: d.data().timestamp?.toDate ? d.data().timestamp.toDate().getTime() : d.data().timestamp || Date.now(),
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
      if (scan.id && user) await deleteDoc(doc(db, "scans", scan.id));
      setScans((prev) => {
        const next = prev.filter((s) => s.id !== scan.id && s.timestamp !== scan.timestamp);
        if (!user) writeLocal("scans", next);
        return next;
      });
    } catch (e) {
      console.error("Delete error:", e);
    }
  };

  async function ensureUserDoc(u) {
    try {
      const uref = doc(db, "users", u.uid);
      const snap = await getDoc(uref);
      if (!snap.exists()) {
        await setDoc(uref, { email: u.email, name: u.displayName, createdAt: serverTimestamp(), totalScans: 0 });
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
      const prepareImage = async (base64) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            const MAX_DIM = 1280;
            const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext("2d");
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL("image/jpeg", 0.8));
          };
          img.src = base64;
        });

      const compressedData = await prepareImage(imageData);
      const { analyzeFaceLocally } = await import("@/lib/vision");
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = compressedData;
      await new Promise((resolve, reject) => {
        img.onload = async () => {
          try { if ("decode" in img) await img.decode(); resolve(); } catch (e) { resolve(); }
        };
        img.onerror = reject;
      });

      let activeHabit = null;
      if (user) {
        const hSnap = await getDocs(query(collection(db, `users/${user.uid}/habits`), where("status", "==", "Active")));
        if (!hSnap.empty) activeHabit = hSnap.docs[0].data();
      } else {
        activeHabit = readLocal("habits", [])[0] || null;
      }

      const localAnalysis = await analyzeFaceLocally(img, activeHabit);

      let analysis = localAnalysis;
      const controller = new AbortController();
      const aiTimeout = setTimeout(() => controller.abort(), 15000);
      try {
        const aiRes = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ image: compressedData, landmarks: { jawline: localAnalysis.jawline, symmetry: localAnalysis.symmetry, proportions: localAnalysis.eyes } }),
        });
        if (aiRes.ok) {
          const aiData = await aiRes.json();
          const ai = aiData.analysis;
          if (ai) {
            // Keep measured geometry; only enrich the narrative.
            analysis = {
              ...localAnalysis,
              coach_notes: ai.coach_notes || localAnalysis.coach_notes,
              aesthetic_profile: {
                ...localAnalysis.aesthetic_profile,
                strengths: ai.aesthetic_profile?.strengths?.length ? ai.aesthetic_profile.strengths : localAnalysis.aesthetic_profile.strengths,
                growth_areas: ai.aesthetic_profile?.growth_areas?.length ? ai.aesthetic_profile.growth_areas : localAnalysis.aesthetic_profile.growth_areas,
              },
              aiPowered: true,
            };
          }
        }
      } catch (aiErr) {
        // Silent: the local geometric engine is the source of truth.
        console.warn("AI enrichment unavailable:", aiErr?.name || aiErr?.message);
      } finally {
        clearTimeout(aiTimeout);
      }

      setResult(analysis);

      const timestamp = Date.now();
      const newScan = { userId: user?.uid || "guest", image: compressedData, analysis, timestamp, _sortDate: timestamp };

      if (user) {
        const docRef = await addDoc(collection(db, "scans"), { ...newScan, timestamp: serverTimestamp() });
        setScans((prev) => [{ ...newScan, id: docRef.id }, ...prev]);
        const uref = doc(db, "users", user.uid);
        const userSnap = await getDoc(uref);
        if (userSnap.exists()) await updateDoc(uref, { totalScans: (userSnap.data()?.totalScans || 0) + 1 });
      } else {
        setScans((prev) => {
          const next = [newScan, ...prev];
          writeLocal("scans", next);
          return next;
        });
      }
    } catch (e) {
      if (e?.code === "NO_FACE") console.warn("No face detected in upload.");
      else console.error("handleUpload error:", e);
      setError(
        e?.code === "NO_FACE" || /no face/i.test(e?.message || "")
          ? "We couldn't find a face in that photo. Try a clear, front-facing shot with even lighting."
          : "The analysis didn't finish. Please try again with another photo."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <main className="relative min-h-screen bg-canvas text-ink selection:bg-bronze/30 selection:text-ink">
      {introVisible && <IntroOverlay />}
      <Background />
      <ParticleCanvas />
      <Navbar />

      <div className="pt-8 md:pt-10 pb-safe relative z-10 w-full flex flex-col items-center px-5 md:px-10 overflow-x-hidden">
        {!authReady ? (
          <div className="flex flex-col items-center justify-center min-h-[60vh]">
            <div className="w-10 h-10 border border-line border-t-bronze rounded-full animate-spin" />
            <p className="mt-8 font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Loading</p>
          </div>
        ) : galleryOpen ? (
          <GalleryView
            scans={scans}
            onBack={() => setGalleryOpen(false)}
            onSelectScan={(s) => { setResult(s.analysis); setCurrentImage(s.image); setGalleryOpen(false); }}
            onDeleteScan={handleDeleteScan}
          />
        ) : (
          <div className="w-full flex flex-col items-center">
            {!result && !analyzing ? (
              <div className="flex flex-col items-center w-full max-w-[1280px] mx-auto mt-10 md:mt-16">
                <Hero />
                <Showcase />
                <Privacy />
                <FAQ />
              </div>
            ) : analyzing ? (
              <div className="flex flex-col items-center justify-center min-h-[60vh] w-full">
                <div className="relative w-20 h-20">
                  <div className="absolute inset-0 border border-line rounded-full" />
                  <div className="absolute inset-0 border border-transparent border-t-bronze rounded-full animate-spin" />
                  <div className="absolute inset-[10px] border border-line rounded-full" />
                </div>
                <p className="mt-10 font-display text-3xl text-ink tracking-[-0.01em]">Reading landmarks</p>
                <p className="mt-3 font-mono text-sm uppercase tracking-[0.06em] text-ink-soft tabular">Processing locally</p>
              </div>
            ) : (
              <ResultsView result={result} image={currentImage} onReset={() => { setResult(null); setCurrentImage(null); }} />
            )}

            {error && !analyzing && (
              <div className="w-full max-w-lg mt-6 p-4 bg-crimson/5 border border-crimson/20 rounded-xl text-crimson text-center text-sm">
                {error}
              </div>
            )}
          </div>
        )}
      </div>

      <UploadModal onUpload={handleUpload} />
      <AuthModal />
      <SettingsModal />

      <footer className="relative z-10 py-10 border-t border-line mt-auto">
        <div className="max-w-6xl mx-auto px-5 md:px-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">
            L1FT <span className="text-ink-soft/50 mx-2">/</span> Open source, privacy first
          </p>
          <div className="flex items-center gap-6">
            <Link href="/routines" className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink transition-colors">Routines</Link>
            <Link href="/connect" className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink transition-colors">Connect</Link>
            <a href={GITHUB} target="_blank" rel="noreferrer" className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
