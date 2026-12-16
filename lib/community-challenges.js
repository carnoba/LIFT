import { addDoc, collection, doc, increment, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { deepClean } from "./deep-clean";
import { readLocal, writeLocal } from "./local-store";
import { sanitizeText, sanitizeList } from "./sanitize";

export const COMMUNITY_COL = "communityChallenges";
const LOCAL_KEY = "communityChallengesLocal";
const DELTA_KEY = "communityParticipantDeltas";

export const SEED_CATALOG = [
  // Posture
  { seedId: "posture-7", title: "7-Day Posture & Neck Alignment Sprint", focus: "Posture", days: 7, cycle: "weekly", summary: "A short reset for forward head and rounded shoulders. Ten minutes a day.", tasks: ["Wall chin tucks x10", "Doorway chest stretch 2 min", "Neutral spine check x3", "Dead-bug x8 each side"], participants: 18 },
  { seedId: "posture-30", title: "30-Day Posture Rebuild", focus: "Posture", days: 30, cycle: "monthly", summary: "Long-horizon alignment: thoracic mobility, deep neck flexors and daily walking.", tasks: ["Chin tucks x10", "Wall angels x8", "Thoracic extension 1 min", "20 min walk"], participants: 19 },
  { seedId: "desk-5", title: "Ergonomic Desk Reset", focus: "Posture", days: 5, cycle: "weekly", summary: "Five days to fix monitor height, chair setup and the habits that creep back in.", tasks: ["Monitor at eye height", "Feet flat, hips above knees", "20-20-20 eye break x3", "Stand and walk 5 min"], participants: 7 },
  // Skin & Grooming
  { seedId: "skin-basic-14", title: "14-Day Skin Barrier Reset", focus: "Skin & Grooming", days: 14, cycle: "14-day", summary: "Gentle cleanse, moisturize, sunscreen. Nothing fancy, done daily.", tasks: ["Cleanse morning + night", "Moisturize", "Sunscreen SPF 30+", "Change pillowcase every 3 days"], participants: 15 },
  { seedId: "skin-sun-7", title: "7-Day Sun & Screen Care", focus: "Skin & Grooming", days: 7, cycle: "weekly", summary: "Sunscreen, hydration and screen breaks for a calmer complexion.", tasks: ["Sunscreen before going out", "2L water", "Screen break every 45 min"], participants: 10 },
  { seedId: "skin-30", title: "30-Day Grooming Consistency", focus: "Skin & Grooming", days: 30, cycle: "monthly", summary: "One month of simple, repeatable grooming habits.", tasks: ["Cleanse + moisturize", "Sunscreen", "Trim/nails weekly", "7+ hours sleep"], participants: 12 },
  // Breathing & Sleep
  { seedId: "breath-14", title: "14-Day Nasal Breathing & Sleep Consistency", focus: "Breathing & Sleep", days: 14, cycle: "14-day", summary: "Build a steady sleep window and nasal breathing habit, tracked one day at a time.", tasks: ["Nasal breathing block 10 min", "Same bedtime window", "No screens 30 min before bed"], participants: 11 },
  { seedId: "sleep-7", title: "7-Day Sleep Window Reset", focus: "Breathing & Sleep", days: 7, cycle: "weekly", summary: "One week to anchor a consistent bedtime and wake window.", tasks: ["Fixed wake time", "No caffeine after 2pm", "Dark, cool room"], participants: 9 },
  { seedId: "sleep-30", title: "30-Day Recovery & Sleep Month", focus: "Breathing & Sleep", days: 30, cycle: "monthly", summary: "The long game for recovery: sleep, nasal breathing and daylight exposure.", tasks: ["8-hour sleep window", "Morning daylight 10 min", "Nasal breathing 10 min"], participants: 8 },
  // Mobility
  { seedId: "mobility-30", title: "Monthly Mobility Reset", focus: "Mobility", days: 30, cycle: "monthly", summary: "One month of daily mobility: hips, thoracic spine and ankles.", tasks: ["Hip flexor stretch 2 min", "Thoracic rotation x8 each side", "Ankle rocks x10", "10 min walk"], participants: 24 },
  { seedId: "hip-7", title: "7-Day Hip Opener", focus: "Mobility", days: 7, cycle: "weekly", summary: "A week of hip mobility for sitting-heavy days.", tasks: ["90/90 hip switch x8", "Hip flexor stretch 2 min", "Glute bridge x12"], participants: 13 },
  { seedId: "ankle-5", title: "5-Day Ankle & Foot Reset", focus: "Mobility", days: 5, cycle: "weekly", summary: "Ankles feed your squat, balance and walking gait.", tasks: ["Ankle rocks x10", "Toe spread x10", "Calf stretch 1 min each"], participants: 6 },
  { seedId: "thoracic-14", title: "14-Day Thoracic Spine Unlock", focus: "Mobility", days: 14, cycle: "14-day", summary: "Counter the rounded desk spine with daily extension and rotation.", tasks: ["Foam roller T-spine x8", "Open book x8 each side", "Wall angels x8"], participants: 9 },
  // Jaw & Neck
  { seedId: "neck-14", title: "14-Day Jaw & Neck Release", focus: "Jaw & Neck", days: 14, cycle: "14-day", summary: "Reduce clenching and neck tension with gentle daily drills.", tasks: ["Masseter release 1 min", "Neck rotation x8 each side", "Jaw rest posture check"], participants: 12 },
  { seedId: "mew-30", title: "30-Day Oral Posture Practice", focus: "Jaw & Neck", days: 30, cycle: "monthly", summary: "Tongue posture, nasal breathing and relaxed jaw over one month.", tasks: ["Tongue to palate check x5", "Nasal breathing 10 min", "Mewing 10 min"], participants: 16 },
  { seedId: "chew-14", title: "14-Day Even Chewing", focus: "Jaw & Neck", days: 14, cycle: "14-day", summary: "Balance both sides of the jaw with mindful chewing.", tasks: ["Chew evenly both sides", "Mastic gum 10 min", "Jaw relaxation check"], participants: 11 },
  { seedId: "neck-5", title: "5-Day Neck Mobility Quick Start", focus: "Jaw & Neck", days: 5, cycle: "weekly", summary: "Five short sessions to free a stiff neck.", tasks: ["Chin tucks x10", "Neck rotation x8", "Upper trap stretch 1 min"], participants: 7 },
  // Eye & Workspace
  { seedId: "screen-14", title: "14-Day Screen Ergonomics & Eye Rest", focus: "Eye & Workspace", days: 14, cycle: "14-day", summary: "Reduce eye strain with distance breaks, blinking drills and a better screen setup.", tasks: ["20-20-20 x5", "Blink drill 1 min", "Screen brightness to ambient", "No phone in bed"], participants: 9 },
  { seedId: "eye-5", title: "5-Day Eye Strain Reset", focus: "Eye & Workspace", days: 5, cycle: "weekly", summary: "Short daily eye breaks for heavy screen weeks.", tasks: ["20-20-20 x5", "Palming 1 min", "Warm compress 2 min"], participants: 8 },
  { seedId: "eye-30", title: "30-Day Digital Eye Care", focus: "Eye & Workspace", days: 30, cycle: "monthly", summary: "A month of eye hygiene and workspace habits.", tasks: ["20-20-20 x5", "Screen distance check", "Evening blue-light wind-down"], participants: 5 },
  // Hydration & Recovery
  { seedId: "water-7", title: "7-Day Hydration Baseline", focus: "Hydration & Recovery", days: 7, cycle: "weekly", summary: "Find your baseline water intake and keep it.", tasks: ["2L water", "Electrolytes with training", "No sugary drinks"], participants: 20 },
  { seedId: "sodium-14", title: "14-Day De-Bloat & Sodium Control", focus: "Hydration & Recovery", days: 14, cycle: "14-day", summary: "Lower sodium, raise potassium and watch the morning face.", tasks: ["Low-sodium meals", "Potassium-rich food", "3L water", "Morning walk"], participants: 17 },
  { seedId: "recovery-30", title: "30-Day Recovery Discipline", focus: "Hydration & Recovery", days: 30, cycle: "monthly", summary: "Sleep, hydration, walking and two rest days a week.", tasks: ["8k steps", "Stretch 5 min", "No training after 9pm"], participants: 10 },
  { seedId: "breath-7", title: "7-Day Box Breathing", focus: "Breathing & Sleep", days: 7, cycle: "weekly", summary: "Five minutes of box breathing to steady heart rate and focus.", tasks: ["Box breathing 5 min", "Shoulders down check", "Evening wind-down"], participants: 9 },
];

export const cycleWindow = (cycle, now = new Date()) => {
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
};

export const daysLeft = (cycle, now = new Date()) => {
  const { end } = cycleWindow(cycle, now);
  return Math.max(0, Math.ceil((end - now) / 86400000));
};

export const cohortIndexForDate = (now = new Date()) =>
  Math.floor(now.getTime() / (7 * 86400000)) % 4;

export const allCatalogForNow = (now = new Date()) =>
  SEED_CATALOG.map((c, i) => ({
    ...c,
    id: `seed-${c.seedId}`,
    seeded: true,
    cohortIndex: i % 4,
    ...cycleWindow(c.cycle, now),
  }));

export const seedChallenges = (now = new Date()) => {
  const cohort = cohortIndexForDate(now);
  return allCatalogForNow(now).filter((c) => c.cohortIndex === cohort);
};

export const normalizeDates = (list = []) =>
  [...new Set((Array.isArray(list) ? list : []).filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();

export const readLocalChallenges = () => readLocal(LOCAL_KEY, []);
export const writeLocalChallenges = (list) => writeLocal(LOCAL_KEY, list);
export const readParticipantDeltas = () => readLocal(DELTA_KEY, {});
export const writeParticipantDeltas = (deltas) => writeLocal(DELTA_KEY, deltas);

export const bumpParticipantDelta = (id, delta) => {
  const deltas = readParticipantDeltas();
  const next = { ...deltas, [id]: (deltas[id] || 0) + delta };
  writeParticipantDeltas(next);
  return next;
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
