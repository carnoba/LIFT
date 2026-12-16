import { auth, db } from "./firebase";
import { doc, setDoc } from "firebase/firestore";
import { deepClean } from "./deep-clean";
import { readLocal, writeLocal } from "./local-store";
import { idbGetScans, idbSetScans } from "./idb-cache";
import { saveCloudRoutine, saveCloudScan } from "./cloud-sync";
import { TOMBSTONES, removeTombstone } from "./tombstones";

const mergeById = (primary, secondary) => {
  const map = new Map();
  for (const item of [...secondary, ...primary]) {
    const key = item.id || `local-${item.timestamp}`;
    map.set(key, { ...(map.get(key) || {}), ...item });
  }
  return [...map.values()];
};

// Puts a soft-deleted item back into its canonical stores and clears the tombstone.
export async function restoreTrashItem(item) {
  if (!item?.data) return null;
  const uid = auth.currentUser?.uid || null;
  const data = item.data;

  if (item.kind === "routine") {
    const routines = readLocal("habits", []);
    if (!routines.some((r) => r.id === data.id || r.habitName === data.habitName)) {
      writeLocal("habits", [data, ...routines]);
    }
    if (uid) {
      try {
        await saveCloudRoutine(uid, data);
      } catch (e) {
        console.warn("Routine restore sync skipped:", e?.code || e?.message);
      }
    }
    removeTombstone(TOMBSTONES.routines, data.id);
  }

  if (item.kind === "scan") {
    const scans = await idbGetScans(uid);
    await idbSetScans(uid, mergeById([data], scans));
    if (uid) {
      try {
        await saveCloudScan(uid, data);
      } catch (e) {
        console.warn("Scan restore sync skipped:", e?.code || e?.message);
      }
    }
    removeTombstone(TOMBSTONES.scans, data.id);
  }

  if (item.kind === "chat") {
    const chats = readLocal("coachChats", []);
    if (!chats.some((c) => c.id === data.id)) writeLocal("coachChats", [data, ...chats]);
    if (uid) {
      try {
        await setDoc(doc(db, `users/${uid}/coachChats`, data.id), deepClean(data), { merge: true });
      } catch (e) {
        console.warn("Chat restore sync skipped:", e?.code || e?.message);
      }
    }
    removeTombstone(TOMBSTONES.chats, data.id);
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("l1ft:restored", { detail: item }));
  }
  return item;
}
