import { addDoc, collection, doc, increment, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { deepClean } from "./deep-clean";
import { readLocal, writeLocal } from "./local-store";
import { sanitizeText, sanitizeList } from "./sanitize";

export const COMMUNITY_COL = "communityChallenges";
const LOCAL_KEY = "communityChallengesLocal";
const DELTA_KEY = "communityParticipantDeltas";

export const SEED_CATALOG = [
  {
    seedId: "posture-7",
    title: "7-Day Posture & Neck Alignment Sprint",
    focus: "Posture",
    days: 7,
    cycle: "weekly",
    summary: "A short reset for forward head and rounded shoulders. Ten minutes a day.",
    tasks: ["Wall chin tucks x10", "Doorway chest stretch 2 min", "Neutral spine check x3", "Dead-bug x8 each side"],
    participants: 18,
  },
  {
    seedId: "breath-14",
    title: "14-Day Nasal Breathing & Sleep Consistency",
    focus: "Breathing",
    days: 14,
    cycle: "14-day",
    summary: "Build a steady sleep window and nasal breathing habit, tracked one day at a time.",
    tasks: ["Nasal breathing block 10 min", "Same bedtime window", "No screens 30 min before bed"],
    participants: 11,
  },
  {
    seedId: "desk-5",
    title: "Ergonomic Desk Reset",
    focus: "Workspace",
    days: 5,
    cycle: "weekly",
    summary: "Five days to fix monitor height, chair setup and the habits that creep back in.",
    tasks: ["Monitor at eye height", "Feet flat, hips above knees", "20-20-20 eye break x3", "Stand and walk 5 min"],
    participants: 7,
  },
  {
    seedId: "mobility-30",
    title: "Monthly Mobility Reset",
    focus: "Mobility",
    days: 30,
    cycle: "monthly",
    summary: "One month of daily mobility: hips, thoracic spine and ankles.",
    tasks: ["Hip flexor stretch 2 min", "Thoracic rotation x8 each side", "Ankle rocks x10", "10 min walk"],
    participants: 24,
  },
  {
    seedId: "screen-14",
    title: "14-Day Screen Ergonomics & Eye Rest",
    focus: "Eyes",
    days: 14,
    cycle: "14-day",
    summary: "Reduce eye strain with distance breaks, blinking drills and a better screen setup.",
    tasks: ["20-20-20 x5", "Blink drill 1 min", "Screen brightness to ambient", "No phone in bed"],
    participants: 9,
  },
];

export function cycleWindow(cycle, now = new Date()) {
  const d = new Date(now);
  if (cycle === "weekly") {
    const day = (d.getDay() + 6) % 7;
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { label: "Weekly Sprint", start, end };
  }
  if (cycle === "14-day") {
    const epoch = new Date(2026, 0, 5);
    const block = Math.floor((d - epoch) / (14 * 86400000));
    const start = new Date(epoch);
    start.setDate(start.getDate() + block * 14);
    const end = new Date(start);
    end.setDate(end.getDate() + 14);
    return { label: "14-Day Cycle", start, end };
  }
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return { label: "Monthly Reset", start, end };
}

export const daysLeft = (cycle, now = new Date()) => {
  const { end } = cycleWindow(cycle, now);
  return Math.max(0, Math.ceil((end - now) / 86400000));
};

export const seedChallenges = (now = new Date()) =>
  SEED_CATALOG.map((c) => ({ ...c, id: `seed-${c.seedId}`, seeded: true, ...cycleWindow(c.cycle, now) }));

export const readLocalChallenges = () => readLocal(LOCAL_KEY, []);
export const writeLocalChallenges = (list) => writeLocal(LOCAL_KEY, list);
export const readParticipantDeltas = () => readLocal(DELTA_KEY, {});
export const writeParticipantDeltas = (deltas) => writeLocal(DELTA_KEY, deltas);

export const bumpParticipantDelta = (id, delta) => {
  const deltas = readParticipantDeltas();
  writeParticipantDeltas({ ...deltas, [id]: (deltas[id] || 0) + delta });
  return { ...deltas, [id]: (deltas[id] || 0) + delta };
};

export const PUBLISH_LIMIT = 3;
const PUBLISH_LOG = "communityPublishLog";

export function publishCooldown(uid = "guest") {
  const key = `${PUBLISH_LOG}:${uid}`;
  const now = Date.now();
  const log = (readLocal(key, []) || []).filter((t) => now - t < 3_600_000);
  return {
    key,
    count: log.length,
    remaining: Math.max(0, PUBLISH_LIMIT - log.length),
    retryMinutes: log.length ? Math.ceil((3_600_000 - (now - log[0])) / 60_000) : 0,
    log,
  };
}

function recordPublish(uid = "guest") {
  const cool = publishCooldown(uid);
  writeLocal(cool.key, [...cool.log, Date.now()]);
}

export async function publishChallenge(data) {
  const uid = data.publishedBy || "guest";
  const cool = publishCooldown(uid);
  if (cool.count >= PUBLISH_LIMIT) {
    return { id: null, blocked: true, message: `Hourly publish limit reached. Try again in ${cool.retryMinutes} min.` };
  }

  const payload = {
    title: sanitizeText(data.title, 80),
    focus: sanitizeText(data.focus || "Structure", 40),
    days: Math.max(1, Math.min(90, Number(data.days) || 7)),
    summary: sanitizeText(data.summary || "A routine shared with the L1FT community.", 280),
    tasks: sanitizeList(data.tasks, 10, 120),
    cycle: data.cycle || "14-day",
    participants: 1,
    activeCount: 1,
    publishedBy: uid,
    createdBy: uid,
    source: data.source || "user",
    createdAt: Date.now(),
  };
  if (!payload.title) return { id: null, blocked: true, message: "Give the routine a name first." };

  try {
    const ref = await addDoc(collection(db, COMMUNITY_COL), deepClean({ ...payload, createdAt: serverTimestamp() }));
    recordPublish(uid);
    return { id: ref.id, cloud: true, challenge: { ...payload, id: ref.id } };
  } catch (e) {
    const local = { ...payload, id: `local-${Date.now()}` };
    writeLocalChallenges([local, ...readLocalChallenges()]);
    recordPublish(uid);
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("l1ft:community"));
    return { id: local.id, cloud: false, error: e?.code || e?.message, challenge: local };
  }
}

export async function joinChallenge(challenge, delta) {
  if (!challenge?.id || String(challenge.id).startsWith("seed-") || String(challenge.id).startsWith("local-")) {
    return bumpParticipantDelta(challenge.id, delta);
  }
  try {
    // Security rules only allow these three fields to change.
    await updateDoc(doc(db, COMMUNITY_COL, challenge.id), {
      activeCount: increment(delta),
      participants: increment(delta),
      updatedAt: serverTimestamp(),
    });
    return null;
  } catch (e) {
    console.warn("Participant count sync skipped:", e?.code || e?.message);
    return bumpParticipantDelta(challenge.id, delta);
  }
}
