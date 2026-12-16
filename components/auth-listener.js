"use client";

import { useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useSessionStore } from "@/lib/store";
import { readLocal } from "@/lib/local-store";
import { idbGetScans } from "@/lib/idb-cache";
import { migrateToCloud } from "@/lib/cloud-sync";

// Keeps the session store fresh on every route and migrates local data once
// per sign-in, no matter which page the user lands on.
export default function AuthListener() {
  const user = useSessionStore((s) => s.user);
  const setUser = useSessionStore((s) => s.setUser);
  const setStatus = useSessionStore((s) => s.setStatus);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setStatus(u ? "authenticated" : "unauthenticated");
    });
    return () => unsub();
  }, [setUser, setStatus]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const scans = await idbGetScans(user.uid);
        const routines = readLocal("habits", []);
        const res = await migrateToCloud(user.uid, { scans, routines });
        if (!cancelled && (res.scansAdded || res.routinesAdded)) console.log("Cloud migration:", res);
      } catch (e) {
        console.warn("Auto migration skipped:", e?.code || e?.message);
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  return null;
}
