// Recently Deleted: IndexedDB-backed soft-delete store with a 24 hour TTL.
const DB_NAME = "l1ft-trash";
const STORE = "items";
const VERSION = 1;
const TTL = 24 * 60 * 60 * 1000;
let dbPromise = null;
let memory = []; // fallback when IndexedDB is unavailable

const emit = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("l1ft:trash"));
};

function openDb() {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB unavailable"));
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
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

async function run(mode, fn) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const store = tx.objectStore(STORE);
      const request = fn(store);
      tx.oncomplete = () => resolve(request?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    return undefined;
  }
}

export async function listTrash() {
  const all = await run("readonly", (store) => store.getAll());
  const items = Array.isArray(all) ? all : memory;
  return [...items].sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
}

export async function addTrash(item) {
  const entry = {
    ...item,
    id: item.id || (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `trash-${Date.now()}`),
    deletedAt: Date.now(),
    expiresAt: Date.now() + TTL,
  };
  const done = await run("readwrite", (store) => store.put(entry));
  if (done === undefined) memory = [entry, ...memory.filter((m) => m.id !== entry.id)];
  emit();
  return entry;
}

export async function removeTrash(id) {
  await run("readwrite", (store) => store.delete(id));
  memory = memory.filter((m) => m.id !== id);
  emit();
}

export async function purgeExpiredTrash() {
  const items = await listTrash();
  const now = Date.now();
  for (const item of items) {
    if ((item.expiresAt || item.deletedAt + TTL) <= now) await removeTrash(item.id);
  }
  return listTrash();
}

export const hoursLeft = (item) => Math.max(1, Math.ceil(((item.expiresAt || 0) - Date.now()) / 3_600_000));
