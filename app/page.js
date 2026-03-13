"use client";

import { useState, useEffect } from "react";
import { onAuthStateChanged, signInWithPopup, setPersistence, browserLocalPersistence } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, collection, addDoc, query, where, orderBy, getDocs, deleteDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useSessionStore, useUIStore } from "@/lib/store";
import { motion } from "framer-motion";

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

export default function Home() {
  const { setUser, setStatus, user, status } = useSessionStore();
  const { galleryOpen, setGalleryOpen } = useUIStore();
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

    // 1. Force Local Persistence at mount
    setPersistence(auth, browserLocalPersistence).catch(console.error);

    // 2. Loop Kill Timeout: Force show UI after 5 seconds no matter what
    const loopKill = setTimeout(() => {
      if (isMounted && !authReady) {
        console.warn("Auth check timed out. Forcing UI display.");
        setAuthReady(true);
      }
    }, 5000);

    // 3. Simple State Listener (Source of Truth)
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!isMounted) return;
      
      if (u) {
        console.log("User detected:", u.email);
        setUser(u);
        setStatus("authenticated");
        ensureUserDoc(u);
        fetchScans(u.uid);
      } else {
        console.log("No user session found.");
        setUser(null);
        setStatus("unauthenticated");
        setScans([]);
      }
      
      // Successfully checked state, clear timeout and show UI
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
      // 1. Get from LocalStorage first (Instant)
      const localScans = JSON.parse(localStorage.getItem(`l1ft_scans_${uid || 'guest'}`) || "[]");
      
      if (uid) {
        const q = query(collection(db, "scans"), where("userId", "==", uid));
        const snap = await getDocs(q);
        const fbScans = snap.docs.map(doc => ({ 
          id: doc.id, 
          ...doc.data(),
          _sortDate: doc.data().timestamp?.toDate ? doc.data().timestamp.toDate().getTime() : doc.data().timestamp || Date.now()
        }));
        
        // Merge & Unique (Prefer Firebase)
        const merged = [...fbScans];
        localScans.forEach(ls => {
          if (!merged.find(fs => fs.slug === ls.slug)) merged.push(ls);
        });
        
        merged.sort((a, b) => b._sortDate - a._sortDate);
        setScans(merged);
      } else {
        setScans(localScans);
      }
    } catch (e) {
      console.error("Fetch scans error:", e);
    }
  }

  const handleDeleteScan = async (scan) => {
    try {
      console.log("Deleting scan:", scan.slug || scan.id);
      
      // 1. Delete from Firestore if it has an ID
      if (scan.id) {
        await deleteDoc(doc(db, "scans", scan.id));
      }
      
      // 2. Delete from LocalStorage (Sync with local state)
      const uid = user?.uid || 'guest';
      const storageKey = `l1ft_scans_${uid}`;
      const localScans = JSON.parse(localStorage.getItem(storageKey) || "[]");
      
      // Filter by slug (if exists) or ID or timestamp as fallback
      const filtered = localScans.filter(ls => {
        if (scan.slug && ls.slug) return ls.slug !== scan.slug;
        if (scan.id && ls.id) return ls.id !== scan.id;
        return ls.timestamp !== scan.timestamp;
      });
      
      localStorage.setItem(storageKey, JSON.stringify(filtered));
      
      // 3. Update UI state
      setScans(prev => prev.filter(s => {
        if (scan.slug && s.slug) return s.slug !== scan.slug;
        return s.timestamp !== scan.timestamp;
      }));
      
    } catch (e) {
      console.error("Delete error:", e);
      alert("Could not delete scan. Check console for details.");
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
    setGalleryOpen(false); // Close gallery if uploading
    console.log("Starting analysis process...");

    try {
      const startTime = Date.now();
      
      // 1. Compression Utility (HTML5 Canvas)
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
      const sizeInKB = Math.round(compressedData.length / 1024);
      console.log(`Compressed image size: ${sizeInKB}KB`);

      if (sizeInKB > 500) {
        console.warn("Compressed image still exceeds 500KB!");
      }
      
      const { analyzeFaceLocally } = await import("@/lib/vision");
      const img = new Image();
      img.src = compressedData;
      await new Promise((resolve) => { img.onload = resolve; });

      const analysis = await analyzeFaceLocally(img);
      
      console.log(`Local analysis completed in ${Date.now() - startTime}ms`);

      setResult(analysis);
      
      // 2. Prepare Scan Object
      const timestamp = Date.now();
      const localSlug = `scan-${user?.uid?.slice(0, 5) || 'guest'}-${timestamp}`;
      const newScan = {
        slug: localSlug,
        userId: user?.uid || 'guest',
        image: compressedData, // Use local compressed data for instant view
        analysis: analysis,
        timestamp: timestamp,
        _sortDate: timestamp
      };

      // 3. Save to LocalStorage (Instant Backup)
      const currentLocal = JSON.parse(localStorage.getItem(`l1ft_scans_${user?.uid || 'guest'}`) || "[]");
      localStorage.setItem(`l1ft_scans_${user?.uid || 'guest'}`, JSON.stringify([newScan, ...currentLocal]));
      setScans(prev => [newScan, ...prev]);

      // 4. Background Sync to Firestore (Base64 Save)
      if (user) {
        setSaving(true);
        (async () => {
          try {
            console.log("Saving to Firestore with Base64 payload...");
            
            // The scan object already contains the compressed Base64 in 'image'
            await addDoc(collection(db, "scans"), {
              ...newScan,
              timestamp: serverTimestamp()
            });

            console.log("Firestore Base64 save successful.");
            
            // 5. Update totalScans in users collection
            const uref = doc(db, "users", user.uid);
            const userSnap = await getDoc(uref);
            if (userSnap.exists()) {
              await updateDoc(uref, {
                totalScans: (userSnap.data()?.totalScans || 0) + 1,
              });
              console.log("User totalScans incremented.");
            }
          } catch (fbErr) {
            console.error("FIRESTORE SAVE FAILED:", fbErr);
            window.alert(`CRITICAL ERROR: Failed to save scan to database. \n\nReason: ${fbErr.message}`);
          } finally {
            setSaving(false);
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
    <main className="relative min-h-screen selection:bg-indigo-500 selection:text-white">
      {/* Animated Intro */}
      {introVisible && <IntroOverlay />}

      {/* Background effects */}
      <Background />
      <ParticleCanvas />

      {/* Navbar */}
      <Navbar />

      {/* Main Content */}
      <div className="pt-28 pb-20 relative z-10 w-full flex flex-col items-center px-4">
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
          <>
            {!result && !analyzing ? (
              <div className="flex flex-col items-center w-full">
                <Hero />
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
                {error && !analyzing && (
                  <div className="w-full max-w-lg mt-6 p-4 bg-orange-50 border border-orange-100 rounded-2xl text-orange-600 text-center text-xs font-bold animate-in slide-in-from-top-2">
                    ⚠️ {error}
                  </div>
                )}
              </div>
            )}
          </>
        )}
        
        {!result && !analyzing && !galleryOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1 }}
            className="w-full"
          >
            <FAQ />
          </motion.div>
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
