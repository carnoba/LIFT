import { readLocal, removeLocal } from "./local-store";

// Asynchronous offline cache for scans (images). localStorage stays for tiny
// metadata, settings and API keys only.
const DB_NAME = "l1ft-cache";
const STORE = "kv";
const VERSION = 1;
let dbPromise = null;

function openDb() {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB unavailable"));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch((e) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

async function idbGet(key) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return undefined;
  }
}

async function idbSet(key, value) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

async function idbDelete(key) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* cache is best-effort */
  }
}

const keyOf = (uid) => `scans:${uid || "guest"}`;

export async function idbGetScans(uid) {
  const cached = await idbGet(keyOf(uid));
  if (Array.isArray(cached)) return cached;

  // One-time migration from the legacy synchronous localStorage cache.
  const legacyKey = uid ? `scans:${uid}` : "scans";
  const legacy = readLocal(legacyKey, []);
  if (legacy.length) {
    await idbSet(keyOf(uid), legacy);
    removeLocal(legacyKey);
  }
  return legacy;
}

export async function idbSetScans(uid, scans) {
  return idbSet(keyOf(uid), scans);
}

export async function idbDeleteScan(uid, id) {
  const scans = await idbGetScans(uid);
  await idbSetScans(uid, scans.filter((s) => s.id !== id));
}

export async function idbClearScans(uid) {
  await idbDelete(keyOf(uid));
}
