import { readLocal, writeLocal, removeLocal } from "./local-store";
import { encodeContext, decodeContext } from "./agent-context";

export const PERMISSION_DEFS = [
  {
    key: "latestScan",
    label: "Latest facial & posture scan metrics",
    detail: "The most recent saved scan: ratios, angles and the overall geometry score.",
    required: true,
  },
  {
    key: "history",
    label: "Full historical track record",
    detail: "Every saved scan plus longitudinal deltas so an agent can see trends.",
  },
  {
    key: "routines",
    label: "Active routines, timer logs and streaks",
    detail: "Routine names, durations, daily check-ins, timer sessions and streaks.",
  },
  {
    key: "landmarks",
    label: "Landmark coordinate vectors (raw geometry)",
    detail: "Normalized 478-point landmark coordinates. Off by default; no photos are ever exposed.",
  },
];

export const defaultPermissions = () =>
  Object.fromEntries(PERMISSION_DEFS.map((p) => [p.key, p.key !== "landmarks"]));

export function readPermissions() {
  return { ...defaultPermissions(), ...readLocal("permissions", {}) };
}

export function writePermissions(permissions) {
  writeLocal("permissions", permissions);
}

export function filterContext(context, permissions) {
  const out = {};
  if (permissions.latestScan && context.latestScan) out.latestScan = context.latestScan;
  if (permissions.history && context.history) out.history = context.history;
  if (permissions.routines && context.routines) out.routines = context.routines;
  if (permissions.landmarks && context.landmarks) out.landmarks = context.landmarks;
  out.privacy = {
    photos: "never shared",
    note: "Only the slices enabled in L1FT permissions are included.",
  };
  return out;
}

const nonce = () =>
  typeof crypto !== "undefined" && crypto.getRandomValues
    ? [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("")
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export function generateToken(permissions, context) {
  const payload = {
    v: 1,
    p: permissions,
    c: filterContext(context, permissions),
    n: nonce(),
    iat: Date.now(),
  };
  return "l1ft_" + encodeContext(payload);
}

export function decodeToken(token) {
  if (!token || !token.startsWith("l1ft_")) return null;
  try {
    const payload = decodeContext(token.slice(5));
    if (!payload || typeof payload !== "object" || !payload.p) return null;
    if (!/^[a-f0-9]{16,64}$/.test(String(payload.n || ""))) return null;
    return payload;
  } catch {
    return null;
  }
}

export const readToken = () => readLocal("syncToken", null);
export const writeToken = (token) => writeLocal("syncToken", token);
export const clearToken = () => removeLocal("syncToken");

export const COACH_PERMISSION_DEFS = [
  { key: "scans", label: "Read facial geometry, hairline & skin audit scans" },
  { key: "activity", label: "Read routines, daily check-ins & timer activity logs" },
  { key: "recommendations", label: "Allow routine recommendations in chat" },
];

export const defaultCoachPermissions = () =>
  Object.fromEntries(COACH_PERMISSION_DEFS.map((p) => [p.key, true]));

export function readCoachPermissions() {
  return { ...defaultCoachPermissions(), ...readLocal("coachPermissions", {}) };
}

export function writeCoachPermissions(permissions) {
  writeLocal("coachPermissions", permissions);
}
