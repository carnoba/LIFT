"use client";

import { useState, useEffect } from "react";
import { onAuthStateChanged, setPersistence, browserLocalPersistence } from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp, getDocs, query, where, collection } from "firebase/firestore";
import dynamic from "next/dynamic";
import { auth, db } from "@/lib/firebase";
import { useSessionStore, useUIStore, useSyncStore } from "@/lib/store";
import Link from "next/link";

import Background from "@/components/background";
import IntroOverlay from "@/components/intro-overlay";
import Hero from "@/components/home/hero";
import Showcase from "@/components/home/showcase";
import Privacy from "@/components/home/privacy";
import ResultsView from "@/components/home/results-view";
import GalleryView from "@/components/home/gallery-view";
import FAQ from "@/components/home/faq";
import { readLocal } from "@/lib/local-store";
import { idbGetScans, idbSetScans } from "@/lib/idb-cache";
import { subscribeScans, saveCloudScan, deleteCloudScan, migrateToCloud, mergeScans } from "@/lib/cloud-sync";
import { readToken } from "@/lib/permissions";
import { syncNow } from "@/lib/sync-client";
import { buildUserContext } from "@/lib/user-context";
import { sanitizeProfile } from "@/lib/sanitize";
import { addTombstone, readTombstones, TOMBSTONES } from "@/lib/tombstones";
import { addTrash, removeTrash } from "@/lib/trash-store";
import { restoreTrashItem } from "@/lib/trash-restore";
import { useToastStore } from "@/lib/store";
import { deleteDoc } from "firebase/firestore";

const UploadModal = dynamic(() => import("@/components/home/upload-modal"), { ssr: false });

const GITHUB = "https://github.com/carnoba/L1FT-Rmastered";

const renderThumb = (dataUrl, max, quality) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });

// Gallery thumbnails: 400px max, kept under 55 KB.
const makeThumbnail = async (dataUrl, max = 400, maxBytes = 55 * 1024) => {
  let dim = max;
  let quality = 0.65;
  let out = await renderThumb(dataUrl, dim, quality);
  for (let i = 0; i < 8 && out.length * 0.75 > maxBytes; i++) {
    quality = Math.max(0.3, quality - 0.08);
    if (i >= 3) dim = Math.max(200, Math.round(dim * 0.8));
    out = await renderThumb(dataUrl, dim, quality);
  }
  return out;
};

export default function Home() {
  const { setUser, setStatus } = useSessionStore();
  const { galleryOpen, setGalleryOpen, homeResetKey } = useUIStore();
  const setSync = useSyncStore((s) => s.setSync);
  const showToast = useToastStore((s) => s.showToast);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [currentImage, setCurrentImage] = useState(null);
  const [currentDate, setCurrentDate] = useState(null);
  const [error, setError] = useState(null);
  const [saveNotice, setSaveNotice] = useState(null);
  const [introVisible, setIntroVisible] = useState(true);
  const [scans, setScans] = useState([]);
  const [authReady, setAuthReady] = useState(false);
  const [user, setLocalUser] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setIntroVisible(false), 3000);
    return () => clearTimeout(timer);
  }, []);

  // Clicking the L1FT logo returns to the landing hero from any view state.
  useEffect(() => {
    if (!homeResetKey) return;
    setResult(null);
    setCurrentImage(null);
    setCurrentDate(null);
    setError(null);
    setSaveNotice(null);
    setAnalyzing(false);
  }, [homeResetKey]);

  useEffect(() => {
    let isMounted = true;
    let unsubScans = null;
    setPersistence(auth, browserLocalPersistence).catch(console.error);

    const loopKill = setTimeout(() => {
      if (isMounted) setAuthReady(true);
    }, 5000);

    const unsubAuth = onAuthStateChanged(auth, async (u) => {
      if (!isMounted) return;
      setLocalUser(u);
      if (unsubScans) { unsubScans(); unsubScans = null; }

      if (u) {
        setUser(u);
        setStatus("authenticated");
        ensureUserDoc(u);
        setSync("connecting");

        unsubScans = subscribeScans(
          u.uid,
          async (cloudScans) => {
            const local = await idbGetScans(u.uid);
            if (!isMounted) return;
            const tombstones = readTombstones(TOMBSTONES.scans);
            const visible = mergeScans(cloudScans, local).filter(
              (scan) => !tombstones.has(scan.id) && !tombstones.has(`local-${scan.timestamp}`)
            );
            setScans(visible);
            setSync("synced");
          },
          (err) => {
            console.error("Scan listener error:", err?.code, err?.message);
            setSync("local", `${err?.code || "error"}: ${err?.message || "listener failed"}`);
            idbGetScans(u.uid).then((local) => { if (isMounted) setScans(local); });
          }
        );
      } else {
        setUser(null);
        setStatus("unauthenticated");
        setSync("local");
        const local = await idbGetScans(null);
        const tombstones = readTombstones(TOMBSTONES.scans);
        if (isMounted) setScans(local.filter((scan) => !tombstones.has(scan.id) && !tombstones.has(`local-${scan.timestamp}`)));
      }
      clearTimeout(loopKill);
      setAuthReady(true);
    });

    return () => {
      isMounted = false;
      unsubAuth();
      unsubScans?.();
      clearTimeout(loopKill);
    };
  }, []);

  const handleDeleteScan = async (scan) => {
    const uid = user?.uid || null;
    const localKey = `local-${scan.timestamp}`;
    addTombstone(TOMBSTONES.scans, scan.id || localKey);

    // Optimistic UI first.
    const next = scans.filter((s) => s.id !== scan.id && s.timestamp !== scan.timestamp);
    setScans(next);

    try {
      const local = await idbGetScans(uid);
      await idbSetScans(uid, local.filter((s) => s.id !== scan.id && s.timestamp !== scan.timestamp));

      const trash = await addTrash({
        kind: "scan",
        label: `Gallery photo · ${new Date(scan.timestamp || Date.now()).toLocaleDateString()}`,
        data: scan,
      });
      showToast("Photo deleted", async () => {
        await restoreTrashItem(trash);
        await removeTrash(trash.id);
        const restored = await idbGetScans(uid);
        setScans((prev) => mergeScans(prev, restored));
      });

      const tasks = [];
      if (user && scan.id && !String(scan.id).startsWith("local-")) {
        tasks.push(deleteCloudScan(uid, scan.id));
        tasks.push(deleteDoc(doc(db, "scans", scan.id)));
      }
      await Promise.allSettled(tasks);

      const syncToken = readToken();
      if (syncToken) {
        const ctx = buildUserContext(next, readLocal("habits", []));
        syncNow(syncToken, { latestScan: ctx.latestScan, history: ctx.history });
      }
    } catch (e) {
      console.error("Delete error:", e?.code || e?.message);
    }
  };

  useEffect(() => {
    const onRestore = async (e) => {
      if (e.detail?.kind !== "scan") return;
      const local = await idbGetScans(user?.uid || null);
      setScans((prev) => mergeScans(prev, local));
    };
    window.addEventListener("l1ft:restored", onRestore);
    return () => window.removeEventListener("l1ft:restored", onRestore);
  }, [user]);

  async function ensureUserDoc(u) {
    try {
      const uref = doc(db, "users", u.uid, "meta", "profile");
      const snap = await getDoc(uref);
      if (!snap.exists()) {
        const profile = sanitizeProfile({ email: u.email, name: u.displayName });
        await setDoc(uref, { ...profile, createdAt: serverTimestamp(), totalScans: 0 });
      }
    } catch (e) {
      console.error(e);
    }
  }

  const handleUpload = async (imageData) => {
    setCurrentImage(imageData);
    setCurrentDate(Date.now());
    setResult(null);
    setError(null);
    setSaveNotice(null);
    setAnalyzing(true);
    setGalleryOpen(false);

    let rendered = false;

    try {
      const prepareImage = async (base64) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            if (!img.width || !img.height) { reject(new Error("Image could not be decoded.")); return; }
            const MAX_DIM = 1280;
            const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            if (!canvas.width || !canvas.height) { reject(new Error("Image could not be decoded.")); return; }
            const ctx = canvas.getContext("2d");
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL("image/jpeg", 0.8));
          };
          img.onerror = () => reject(new Error("Image could not be decoded."));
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
        img.onerror = () => reject(new Error("Image could not be decoded."));
      });

      let activeHabit = null;
      try {
        if (user) {
          const hSnap = await getDocs(query(collection(db, `users/${user.uid}/routines`), where("status", "==", "Active")));
          if (!hSnap.empty) activeHabit = hSnap.docs[0].data();
        } else {
          activeHabit = readLocal("habits", [])[0] || null;
        }
      } catch (habitErr) {
        console.warn("Routine context skipped:", habitErr?.code || habitErr?.message);
      }

      const localAnalysis = await analyzeFaceLocally(img, activeHabit);
      setResult(localAnalysis);
      rendered = true;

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
            setResult(analysis);
          }
        }
      } catch (aiErr) {
        console.warn("AI enrichment unavailable:", aiErr?.name || aiErr?.message);
      } finally {
        clearTimeout(aiTimeout);
      }

      const thumbData = await makeThumbnail(compressedData);
      const timestamp = Date.now();
      const uid = user?.uid || null;
      const newScan = { userId: user?.uid || "guest", image: thumbData, analysis, timestamp, _sortDate: timestamp };
      let saved = { ...newScan, id: `local-${timestamp}` };

      if (user) {
        try {
          const cloudId = await saveCloudScan(user.uid, { ...newScan, timestamp });
          saved = { ...newScan, id: cloudId };
        } catch (fbErr) {
          console.error("Firestore scan save failed:", fbErr?.code, fbErr?.message);
          setSaveNotice("Saved to this device. Cloud sync is unavailable right now.");
        }
      }

      // Always mirror locally in IndexedDB: the Gallery never loses a scan.
      const local = await idbGetScans(uid);
      await idbSetScans(uid, mergeScans([saved], local));
      setScans((prev) => mergeScans([saved], prev));

      const syncToken = readToken();
      if (syncToken) {
        const ctx = buildUserContext(mergeScans([saved], scans), readLocal("habits", []));
        syncNow(syncToken, { latestScan: ctx.latestScan, history: ctx.history });
      }
    } catch (e) {
      if (e?.code === "NO_FACE") console.warn("No face detected in upload.");
      else console.error("handleUpload failed:", e?.name, e?.code, e?.message);
      if (!rendered) {
        const msg = e?.code === "NO_FACE" || /no face/i.test(e?.message || "")
          ? "No face detected in frame. Try a clear, front-facing photo with even lighting."
          : /initialize|WASM|model/i.test(e?.message || "")
            ? "Vision engine failed to initialize. Check your connection and try again."
            : /decode|image/i.test(e?.message || "")
              ? "Image could not be decoded. Try a JPEG, PNG or WEBP photo."
              : "Analysis stopped unexpectedly. Please try again.";
        setError(msg);
      }
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <main className="relative min-h-screen bg-canvas text-ink selection:bg-bronze/30 selection:text-ink">
      {introVisible && <IntroOverlay />}
      <Background />

      <div className="pt-0 pb-safe relative z-10 w-full flex flex-col items-center px-5 md:px-10 overflow-x-hidden">
        {!authReady ? (
          <div className="flex flex-col items-center justify-center min-h-[60vh]">
            <div className="w-10 h-10 border border-line border-t-bronze rounded-full animate-spin" />
            <p className="mt-8 font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Loading</p>
          </div>
        ) : galleryOpen ? (
          <GalleryView
            scans={scans}
            onBack={() => setGalleryOpen(false)}
            onSelectScan={(s) => { setResult(s.analysis); setCurrentImage(s.image); setCurrentDate(s.timestamp); setGalleryOpen(false); }}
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
              <ResultsView result={result} image={currentImage} date={currentDate} onReset={() => { setResult(null); setCurrentImage(null); }} />
            )}

            {error && !analyzing && (
              <div className="w-full max-w-lg mt-6 p-4 bg-crimson/5 border border-crimson/20 rounded-xl text-crimson text-center text-sm">
                {error}
              </div>
            )}

            {saveNotice && !analyzing && (
              <div className="w-full max-w-lg mt-6 p-4 bg-bronze/5 border border-bronze/25 rounded-xl text-bronze text-center text-sm">
                {saveNotice}
              </div>
            )}
          </div>
        )}
      </div>

      <UploadModal onUpload={handleUpload} />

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
