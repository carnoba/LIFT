"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, LogOut, RotateCcw, Target } from "lucide-react";
import { useUIStore, useSessionStore } from "@/lib/store";
import { auth } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { readLocal, writeLocal } from "@/lib/local-store";

const GOALS = ["Structure", "Symmetry", "Skin", "Definition"];

export default function SettingsModal() {
  const { settingsModalOpen, setSettingsModalOpen } = useUIStore();
  const { user } = useSessionStore();
  const [goal, setGoal] = useState("Structure");
  const [confirmReset, setConfirmReset] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (settingsModalOpen) {
      setGoal(readLocal("goal", "Structure"));
      setConfirmReset(false);
      setSaved(false);
    }
  }, [settingsModalOpen]);

  if (!settingsModalOpen) return null;

  const saveGoal = (g) => {
    setGoal(g);
    writeLocal("goal", g);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const resetData = () => {
    writeLocal("quests", null);
    writeLocal("chat", []);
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
        className="absolute inset-0 bg-ink/40 backdrop-blur-sm"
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
