"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Download, Upload, Link2, X, Check } from "lucide-react";
import HabitTracker from "@/components/habits/habit-tracker";
import CommunityChallenges from "@/components/routines/community-challenges";
import LiveMonitor from "@/components/routines/live-monitor";
import TrashPill from "@/components/trash-pill";
import { useSessionStore } from "@/lib/store";
import { readLocal, writeLocal } from "@/lib/local-store";
import { saveCloudRoutine } from "@/lib/cloud-sync";
import { encodeContext, decodeContext } from "@/lib/agent-context";
import { sanitizeText, sanitizeList } from "@/lib/sanitize";
import { db } from "@/lib/firebase";
import { addDoc, collection, getDocs, query, serverTimestamp, where } from "firebase/firestore";

const TABS = [
  { id: "mine", label: "My Routines" },
  { id: "community", label: "Community Challenges" },
];

const toMillis = (v) => {
  if (!v) return Date.now();
  if (typeof v === "number") return v;
  if (v.toDate) return v.toDate().getTime();
  if (v.seconds) return v.seconds * 1000;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? Date.now() : t;
};

const normalize = (r) => ({
  habitName: sanitizeText(r.habitName || r.name || "Imported routine", 80),
  focus: sanitizeText(r.focus || "Structure", 40),
  duration: Number(r.duration) || 28,
  tasks: sanitizeList(r.tasks, 10, 120),
  startDate: toMillis(r.startDate),
  relapseLog: Array.isArray(r.relapseLog) ? r.relapseLog.map(toMillis) : [],
  completedDates: Array.isArray(r.completedDates) ? r.completedDates : [],
  status: r.status || "Active",
});

const strip = (r) => ({
  habitName: r.habitName,
  focus: r.focus || "Structure",
  duration: r.duration || 28,
  tasks: r.tasks || [],
  startDate: toMillis(r.startDate),
  relapseLog: (r.relapseLog || []).map(toMillis),
  completedDates: r.completedDates || [],
  status: r.status || "Active",
});

export default function RoutineHub() {
  const { user } = useSessionStore();
  const [tab, setTab] = useState("mine");
  const [routines, setRoutines] = useState([]);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [pending, setPending] = useState(null);
  const [notice, setNotice] = useState("");
  const [focusRoutine, setFocusRoutine] = useState("");
  const fileRef = useRef(null);

  const loadRoutines = useCallback(async () => {
    if (user) {
      try {
        const snap = await getDocs(query(collection(db, `users/${user.uid}/routines`), where("status", "==", "Active")));
        setRoutines(snap.docs.map((d) => d.data()));
      } catch (e) {
        console.error("Routine load error:", e);
        setRoutines(readLocal("habits", []));
      }
    } else {
      setRoutines(readLocal("habits", []));
    }
  }, [user]);

  useEffect(() => { loadRoutines(); }, [loadRoutines]);

  useEffect(() => {
    setFocusRoutine(new URLSearchParams(window.location.search).get("routine") || "");
    const param = new URLSearchParams(window.location.search).get("import");
    if (!param) return;
    try {
      const data = decodeContext(param);
      const list = Array.isArray(data) ? data : data.routines || [];
      if (list.length) setPending(list.map(normalize));
    } catch {
      setNotice("That import link is not valid routine JSON.");
    }
  }, []);

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 2600);
  };

  const payload = () => ({
    app: "L1FT",
    type: "routine-set",
    version: 1,
    exportedAt: new Date().toISOString(),
    routines: routines.map(strip),
  });

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(payload(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `l1ft-routines-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash("Routine set exported.");
  };

  const copyLink = async () => {
    const url = `${window.location.origin}/routines?import=${encodeContext(payload())}`;
    try {
      await navigator.clipboard.writeText(url);
      flash("Share link copied.");
    } catch {
      flash("Clipboard blocked. Use JSON export instead.");
    }
  };

  const applyImport = async (list) => {
    const routinesToAdd = (list || []).map(normalize);
    if (!routinesToAdd.length) return;
    if (user) {
      for (const r of routinesToAdd) {
        await saveCloudRoutine(user.uid, {
          ...r,
          startDate: serverTimestamp(),
          createdAt: serverTimestamp(),
          bestStreak: 0,
        });
      }
      await loadRoutines();
      flash(`${routinesToAdd.length} routine${routinesToAdd.length === 1 ? "" : "s"} imported.`);
    } else {
      const existing = readLocal("habits", []);
      writeLocal("habits", [...routinesToAdd.map((r) => ({ ...r, id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` })), ...existing]);
      flash(`${routinesToAdd.length} routine${routinesToAdd.length === 1 ? "" : "s"} imported. Reloading...`);
      setTimeout(() => window.location.reload(), 700);
    }
    setPending(null);
    setImportOpen(false);
    setImportText("");
    window.history.replaceState(null, "", "/routines");
  };

  const importFromText = () => {
    try {
      const data = JSON.parse(importText);
      const list = Array.isArray(data) ? data : data.routines || [];
      if (!list.length) throw new Error("No routines found");
      applyImport(list);
    } catch (e) {
      flash("Could not read that JSON: " + e.message.slice(0, 60));
    }
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportText(await file.text());
    setImportOpen(true);
    e.target.value = "";
  };

  return (
    <div className="w-full max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-line pb-6 mb-8">
        <div>
          <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-3">Routines</p>
          <h1 className="font-display text-4xl md:text-6xl text-ink tracking-[-0.02em] leading-none">
            Build it. Share it. <span className="italic text-bronze">Repeat it.</span>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TrashPill />
          <button
            onClick={exportJson}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
          >
            <Upload className="w-3.5 h-3.5" /> Import
          </button>
          <button
            onClick={copyLink}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-colors"
          >
            <Link2 className="w-3.5 h-3.5" /> Share link
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} aria-label="Import routine JSON file" />
        </div>
      </div>

      <div className="mb-6"><LiveMonitor /></div>

      <div className="flex items-center gap-2 mb-8" role="tablist" aria-label="Routines sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`px-5 py-2.5 rounded-full font-mono text-sm uppercase tracking-[0.06em] border transition-colors ${
              tab === t.id ? "bg-forest text-white border-forest" : "bg-card text-ink-soft border-line hover:border-line-strong hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {pending && (
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl border border-bronze/30 bg-bronze/5">
          <div>
            <p className="font-mono text-sm uppercase tracking-[0.06em] text-bronze mb-1">Shared routine set</p>
            <p className="text-sm text-ink">Import {pending.length} routine{pending.length === 1 ? "" : "s"} from this link?</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => applyImport(pending)} className="px-5 py-2.5 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38]">
              Import
            </button>
            <button onClick={() => { setPending(null); window.history.replaceState(null, "", "/routines"); }} className="px-4 py-2.5 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:border-line-strong">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className="mb-6 flex items-center gap-2 text-sm text-forest bg-forest/5 border border-forest/20 rounded-xl px-4 py-3">
          <Check className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}

      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        {tab === "mine" ? <HabitTracker focusRoutine={focusRoutine} /> : <CommunityChallenges />}
      </motion.div>

      <AnimatePresence>
        {importOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setImportOpen(false)} className="absolute inset-0 bg-ink/45" />
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 14 }}
              className="relative w-full max-w-lg bg-card border border-line rounded-2xl p-6 md:p-8 shadow-panel"
            >
              <button onClick={() => setImportOpen(false)} aria-label="Close import" className="absolute top-5 right-5 w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink-soft hover:text-ink">
                <X className="w-4 h-4" />
              </button>
              <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-2">Import</p>
              <h2 className="font-display text-2xl text-ink mb-5">Paste a routine set</h2>
              <textarea
                rows={8}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='{"routines":[{"habitName":"Neck reset","focus":"Posture","duration":7,"tasks":["Chin tucks x10"]}]}'
                className="w-full bg-canvas border border-line rounded-xl px-4 py-3 font-mono text-sm text-ink focus:outline-none focus:border-line-strong resize-none"
              />
              <button
                onClick={importFromText}
                disabled={!importText.trim()}
                className="mt-4 w-full py-3 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] disabled:opacity-40 transition-colors"
              >
                Import routines
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
