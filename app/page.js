"use client";

import { useState, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, collection, addDoc } from "firebase/firestore";
import { ref, uploadString, getDownloadURL } from "firebase/storage";
import { auth, db, storage } from "@/lib/firebase";
import { useSessionStore, useUIStore } from "@/lib/store";

import Navbar from "@/components/navbar";
import Background from "@/components/background";
import ParticleCanvas from "@/components/particle-canvas";
import IntroOverlay from "@/components/intro-overlay";
import Hero from "@/components/home/hero";
import UploadModal from "@/components/home/upload-modal";
import ResultsView from "@/components/home/results-view";
import FAQ from "@/components/home/faq";

export default function Home() {
  const { setUser, setStatus } = useSessionStore();
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [currentImage, setCurrentImage] = useState(null);
  const [error, setError] = useState(null);
  const [introVisible, setIntroVisible] = useState(true);

  // Hide intro after animation
  useEffect(() => {
    const timer = setTimeout(() => setIntroVisible(false), 3000);
    return () => clearTimeout(timer);
  }, []);

  // Sync Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUser(user);
        setStatus("authenticated");
        ensureUserDoc(user);
      } else {
        setUser(null);
        setStatus("unauthenticated");
      }
    });
    return unsub;
  }, []);

  async function ensureUserDoc(user) {
    try {
      const uref = doc(db, "users", user.uid);
      const snap = await getDoc(uref);
      if (!snap.exists()) {
        await setDoc(uref, {
          email: user.email,
          name: user.displayName,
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
    console.log("Starting analysis process...");

    try {
      const startTime = Date.now();
      
      const { analyzeFaceLocally } = await import("@/lib/vision");
      const img = new Image();
      img.src = imageData;
      await new Promise((resolve) => { img.onload = resolve; });

      const analysis = await analyzeFaceLocally(img);
      
      console.log(`Local analysis completed in ${Date.now() - startTime}ms`);

      setResult(analysis);

      // We do NOT want Firebase to block the UI or hang the analyzing state if it fails.
      // Save to Firebase asynchronously
      const user = auth.currentUser;
      if (user) {
        // Run as floating promise
        (async () => {
          try {
            console.log("Saving to Firebase...");
            const storageRef = ref(storage, `scans/${user.uid}/${Date.now()}.jpg`);
            await uploadString(storageRef, imageData, "data_url");
            const downloadUrl = await getDownloadURL(storageRef);

            await addDoc(collection(db, "scans"), {
              userId: user.uid,
              image: downloadUrl,
              analysis: analysis,
              timestamp: serverTimestamp(),
            });

            const uref = doc(db, "users", user.uid);
            const snap = await getDoc(uref);
            await updateDoc(uref, {
              totalScans: (snap.data()?.totalScans || 0) + 1,
            });
            console.log("Firebase save complete.");
          } catch (fbErr) {
            console.error("Firebase save error:", fbErr);
          }
        })();
      }
    } catch (e) {
      console.error("handleUpload error:", e);
      setError(e.message);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <main className="relative min-h-screen">
      {/* Animated Intro */}
      {introVisible && <IntroOverlay />}

      {/* Background effects */}
      <Background />
      <ParticleCanvas />

      {/* Navbar */}
      <Navbar />

      {/* Main Content */}
      <div className="pt-28 pb-20 relative z-10 w-full flex flex-col items-center px-4">
        {!result && !analyzing ? (
          <div className="flex flex-col items-center w-full">
            <Hero />
          </div>
        ) : (
          <div className="animate-in fade-in duration-700 w-full flex flex-col items-center">
            {analyzing ? (
              <div className="flex flex-col items-center justify-center min-h-[60vh] w-full">
                <div className="relative">
                  <div className="w-20 h-20 border-4 border-indigo-100 rounded-full" />
                  <div className="absolute inset-0 w-20 h-20 border-4 border-t-indigo-500 border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin" />
                </div>
                <h2 className="mt-8 text-2xl font-display text-slate-800 text-center">Analyzing...</h2>
                <p className="mt-2 text-slate-400 text-sm font-medium text-center">Processing your facial data with AI</p>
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

        {!result && !analyzing && <FAQ />}

        {error && (
          <div className="w-full max-w-md mx-auto mt-8 p-4 bg-red-50 border border-red-100 rounded-2xl text-red-500 text-center text-sm font-medium shadow-sm">
            {error}
          </div>
        )}
      </div>

      <UploadModal onUpload={handleUpload} />

      <footer className="relative z-10 py-12 text-center border-t border-slate-100">
        <p className="text-xs font-medium text-slate-300 uppercase tracking-[0.3em]">
          L1FT Evolution System · Powered by AI
        </p>
      </footer>
    </main>
  );
}
