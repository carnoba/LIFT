const PREFIX = "l1ft:";

export function readLocal(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeLocal(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent("l1ft:local", { detail: { key } }));
  } catch {
    /* storage full or blocked: guest progress is best-effort */
  }
}

export function removeLocal(key) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(PREFIX + key);
}

export const todayKey = (date = new Date()) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const guestScans = () => readLocal("scans", []);
export const guestHabits = () => readLocal("habits", []);
export const guestGoal = () => readLocal("goal", "Structure");

export const scansKey = (uid) => (uid ? `scans:${uid}` : "scans");
export const localScans = (uid) => readLocal(scansKey(uid), []);
export const saveLocalScans = (uid, list) => writeLocal(scansKey(uid), list);
