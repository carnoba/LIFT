"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, LogOut, RotateCcw, Target, ShieldCheck } from "lucide-react";
import { useUIStore, useSessionStore } from "@/lib/store";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { readLocal, writeLocal } from "@/lib/local-store";
import { idbGetScans } from "@/lib/idb-cache";
import { migrateToCloud } from "@/lib/cloud-sync";
import { COACH_PERMISSION_DEFS, readCoachPermissions, writeCoachPermissions } from "@/lib/permissions";
import SyncStatus from "@/components/sync-status";

const GOALS = ["Structure", "Symmetry", "Skin", "Definition"];

export default function SettingsModal() {
  const { settingsModalOpen, setSettingsModalOpen } = useUIStore();
  const { user } = useSessionStore();
  const [goal, setGoal] = useState("Structure");
  const [confirmReset, setConfirmReset] = useState(false);
  const [saved, setSaved] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState(null);
  const [coachPerms, setCoachPerms] = useState({});

  useEffect(() => {
    if (settingsModalOpen) {
      setGoal(readLocal("goal", "Structure"));
      setConfirmReset(false);
      setSaved(false);
      setSyncMsg(null);
      setCoachPerms(readCoachPermissions());
    }
  }, [settingsModalOpen]);

  const toggleCoachPerm = (key) => {
    const next = { ...coachPerms, [key]: !coachPerms[key] };
    setCoachPerms(next);
    writeCoachPermissions(next);
    if (user) {
      setDoc(
        doc(db, `users/${user.uid}/meta`, "connection"),
        { coachPermissions: next, updatedAt: serverTimestamp() },
        { merge: true }
      ).catch((e) => console.warn("Coach permission sync skipped:", e?.code || e?.message));
    }
  };

  if (!settingsModalOpen) return null;

  const saveGoal = (g) => {
    setGoal(g);
    writeLocal("goal", g);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const handleCloudSync = async () => {
    if (!user) {
      setSyncMsg("Sign in to sync local data to the cloud.");
      return;
    }
    setSyncing(true);
    setSyncMsg(null);
    try {
      const scans = await idbGetScans(user.uid);
      const routines = readLocal("habits", []);
      const res = await migrateToCloud(user.uid, { scans, routines });
      setSyncMsg(`Synced ${res.scansAdded} scans and ${res.routinesAdded} routines to your account.`);
    } catch (e) {
      setSyncMsg(`Sync failed: ${e?.code || e?.message || "unknown error"}`);
    } finally {
      setSyncing(false);
    }
  };

  const resetData = () => {
    writeLocal("sprints", {});
    const habits = readLocal("habits", []);
    writeLocal("habits", habits.map((h) => ({ ...h, completions: [] })));
    setConfirmReset(false);
    setSettingsModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setSettingsModalOpen(false)}
        className="absolute inset-0 bg-ink/50"
      />
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-md bg-card rounded-2xl border border-line shadow-panel overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Account settings"
      >
        <div className="p-6 md:p-8 flex items-start justify-between border-b border-line">
          <div>
            <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-2">Settings</p>
            <h2 className="text-2xl font-display text-ink">Your account</h2>
          </div>
          <button
            onClick={() => setSettingsModalOpen(false)}
            className="w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 md:p-8 space-y-8">
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Identity</p>
            </div>
            <p className="text-sm text-ink truncate">{user?.email || "Guest session (saved locally)"}</p>
            <p className="text-sm text-ink-soft mt-1">{user ? "Synced to your account" : "Progress is stored in this browser"}</p>
          </div>

          <div className="border-t border-line pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Account sync</p>
              <SyncStatus />
            </div>
            <button
              onClick={handleCloudSync}
              disabled={syncing}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-full bg-forest text-white text-sm font-mono uppercase tracking-[0.06em] hover:bg-[#254D38] disabled:opacity-50 transition-colors"
            >
              {syncing ? "Syncing…" : "Sync Local Data to Cloud"}
            </button>
            {syncMsg && <p className="text-sm text-ink-soft mt-2 leading-relaxed">{syncMsg}</p>}
          </div>

          <div className="border-t border-line pt-6">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="w-4 h-4 text-bronze" />
              <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Coach &amp; agent data permissions</p>
            </div>
            <div className="space-y-1">
              {COACH_PERMISSION_DEFS.map((perm) => (
                <label key={perm.key} className="flex items-start gap-3 py-2 cursor-pointer border-b border-line last:border-0">
                  <input
                    type="checkbox"
                    checked={!!coachPerms[perm.key]}
                    onChange={() => toggleCoachPerm(perm.key)}
                    className="mt-1 w-4 h-4 accent-[#1B3B2B]"
                  />
                  <span className="text-sm text-ink leading-snug">{perm.label}</span>
                </label>
              ))}
            </div>
            <p className="text-sm text-ink-soft mt-2 leading-relaxed">
              These control the in-app coach and are saved to this browser (and your account when signed in).
              MCP agent permissions live on Connect.
            </p>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-3">
              <Target className="w-4 h-4 text-bronze" />
              <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Goal focus</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {GOALS.map((g) => (
                <button
                  key={g}
                  onClick={() => saveGoal(g)}
                  className={`px-4 py-3 rounded-xl border text-sm transition-colors ${
                    goal === g
                      ? "bg-forest text-white border-forest"
                      : "bg-card text-ink border-line hover:border-line-strong"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
            {saved && <p className="text-sm text-emerald mt-2">Goal updated.</p>}
          </div>

          <div className="border-t border-line pt-6">
            {confirmReset ? (
              <div className="space-y-3">
                <p className="text-sm text-ink-soft">This clears challenge progress, saved context and routine check-ins. Saved scans and routines stay.</p>
                <div className="flex gap-2">
                  <button onClick={() => setConfirmReset(false)} className="flex-1 py-3 rounded-full border border-line text-sm text-ink-soft hover:border-line-strong">
                    Cancel
                  </button>
                  <button onClick={resetData} className="flex-1 py-3 rounded-full bg-crimson text-white text-sm hover:bg-[#8f3427] transition-colors">
                    Reset data
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setConfirmReset(true)}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-full border border-line text-sm text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
              >
                <RotateCcw className="w-4 h-4" /> Reset routine data
              </button>
            )}
          </div>

          {user && (
            <button
              onClick={() => {
                signOut(auth);
                setSettingsModalOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-full border border-crimson/30 text-crimson text-sm hover:bg-crimson/5 transition-colors"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
