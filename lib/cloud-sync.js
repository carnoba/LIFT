import {
  collection,
  doc,
  onSnapshot,
  getDocs,
  query,
  where,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import { deepClean } from "./deep-clean";

export const scansCol = (uid) => collection(db, "users", uid, "scans");
export const routinesCol = (uid) => collection(db, "users", uid, "routines");
export const connectionDoc = (uid) => doc(db, "users", uid, "meta", "connection");

const toMillis = (v) => {
  if (!v) return 0;
  if (typeof v === "number") return v;
  if (v.toDate) return v.toDate().getTime();
  if (v.seconds) return v.seconds * 1000;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? 0 : t;
};

export const normalizeScan = (id, data) => ({
  id,
  ...data,
  _sortDate: toMillis(data.timestamp) || toMillis(data._sortDate),
});

export function subscribeScans(uid, onData, onError) {
  return onSnapshot(
    scansCol(uid),
    (snap) => onData(snap.docs.map((d) => normalizeScan(d.id, d.data()))),
    onError
  );
}

export function subscribeRoutines(uid, onData, onError) {
  return onSnapshot(
    routinesCol(uid),
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError
  );
}

export async function fetchLegacyScans(uid) {
  try {
    const snap = await getDocs(query(collection(db, "scans"), where("userId", "==", uid)));
    return snap.docs.map((d) => normalizeScan(d.id, d.data()));
  } catch (e) {
    console.warn("Legacy scans read skipped:", e?.code || e?.message);
    return [];
  }
}

export async function fetchLegacyRoutines(uid) {
  const out = [];
  try {
    const snap = await getDocs(query(collection(db, "routines"), where("userId", "==", uid)));
    out.push(...snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  } catch (e) {
    console.warn("Legacy routines read skipped:", e?.code || e?.message);
  }
  try {
    const snap = await getDocs(collection(db, "users", uid, "habits"));
    out.push(...snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  } catch (e) {
    console.warn("Habits collection read skipped:", e?.code || e?.message);
  }
  return out;
}

export async function saveCloudScan(uid, scan) {
  const ref = scan.id && !String(scan.id).startsWith("local-")
    ? doc(scansCol(uid), scan.id)
    : doc(scansCol(uid));
  const { _sortDate, id, ...rest } = scan;
  await setDoc(ref, deepClean({ ...rest, userId: uid, updatedAt: serverTimestamp() }), { merge: true });
  return ref.id;
}

export async function saveCloudRoutine(uid, routine) {
  const ref = routine.id && !String(routine.id).startsWith("local-")
    ? doc(routinesCol(uid), routine.id)
    : doc(routinesCol(uid));
  const { id, ...rest } = routine;
  await setDoc(ref, deepClean({ ...rest, userId: uid, updatedAt: serverTimestamp() }), { merge: true });
  return ref.id;
}

export async function deleteCloudScan(uid, id) {
  if (!id || String(id).startsWith("local-")) return;
  await deleteDoc(doc(scansCol(uid), id));
}

export async function deleteCloudRoutine(uid, id) {
  if (!id || String(id).startsWith("local-")) return;
  await deleteDoc(doc(routinesCol(uid), id));
}

const routineKey = (r) => `${r.habitName || r.name || "routine"}|${toMillis(r.startDate)}`;
const scanKey = (s) => s.id || `t-${toMillis(s.timestamp) || toMillis(s._sortDate)}`;

// Copies legacy cloud docs and local-only data into the unified paths.
export async function migrateToCloud(uid, { scans = [], routines = [] } = {}) {
  const [scanSnap, routineSnap, legacyScans, legacyRoutines] = await Promise.all([
    getDocs(scansCol(uid)),
    getDocs(routinesCol(uid)),
    fetchLegacyScans(uid),
    fetchLegacyRoutines(uid),
  ]);

  const scanIds = new Set();
  const scanTimes = new Set();
  const routineKeys = new Set();

  const registerScan = (s) => { scanIds.add(s.id); const t = toMillis(s.timestamp) || toMillis(s._sortDate); if (t) scanTimes.add(t); };

  scanSnap.docs.forEach((d) => registerScan(normalizeScan(d.id, d.data())));
  routineSnap.docs.forEach((d) => routineKeys.add(routineKey(d.data())));

  let scansAdded = 0;
  let routinesAdded = 0;

  for (const s of legacyScans) {
    if (scanIds.has(s.id) || (toMillis(s.timestamp) && scanTimes.has(toMillis(s.timestamp)))) continue;
    const id = await saveCloudScan(uid, { ...s, userId: uid });
    registerScan({ ...s, id });
    scansAdded++;
  }
  for (const r of legacyRoutines) {
    const key = routineKey(r);
    if (routineKeys.has(key)) continue;
    await saveCloudRoutine(uid, { ...r, userId: uid });
    routineKeys.add(key);
    routinesAdded++;
  }
  for (const s of scans) {
    const t = toMillis(s.timestamp) || toMillis(s._sortDate);
    if (scanIds.has(s.id) || (t && scanTimes.has(t))) continue;
    const id = await saveCloudScan(uid, { ...s, userId: uid });
    registerScan({ ...s, id });
    scansAdded++;
  }
  for (const r of routines) {
    const key = routineKey(r);
    if (routineKeys.has(key)) continue;
    await saveCloudRoutine(uid, { ...r, userId: uid });
    routineKeys.add(key);
    routinesAdded++;
  }

  return { scansAdded, routinesAdded };
}

export const mergeScans = (primary = [], secondary = []) => {
  const map = new Map();
  for (const scan of [...secondary, ...primary]) {
    const key = scan.id || `local-${scan.timestamp}`;
    map.set(key, { ...(map.get(key) || {}), ...scan });
  }
  const time = (s) => s._sortDate || (typeof s.timestamp === "number" ? s.timestamp : 0);
  return [...map.values()].sort((a, b) => time(b) - time(a));
};
