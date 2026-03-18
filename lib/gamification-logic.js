import { db } from "./firebase";
import { 
  collection, 
  query, 
  getDocs, 
  setDoc, 
  doc, 
  serverTimestamp, 
  getDoc 
} from "firebase/firestore";

export const BADGE_LEVELS = [
  { id: "initiator", name: "Initiator", icon: "🥉", requirement: 1, description: "1-day streak (Any habit)" },
  { id: "disciplined", name: "Disciplined", icon: "🥈", requirement: 3, description: "3-day streak" },
  { id: "warrior", name: "Warrior", icon: "🥇", requirement: 7, description: "7-day streak" },
  { id: "legend", name: "Aesthetic Legend", icon: "🔥", requirement: 30, description: "30-day streak" }
];

export async function getMaxStreak(userId) {
  if (!userId) return 0;
  const habitsSnap = await getDocs(collection(db, `users/${userId}/habits`));
  if (habitsSnap.empty) return 0;

  let maxStreak = 0;
  habitsSnap.forEach(doc => {
    const data = doc.data();
    let lastStartTime = data.startDate?.toDate ? data.startDate.toDate().getTime() : Date.now();
    if (data.relapseLog && data.relapseLog.length > 0) {
      const lastR = data.relapseLog[data.relapseLog.length - 1];
      lastStartTime = lastR.toDate ? lastR.toDate().getTime() : lastR;
    }
    const streak = Math.floor((Date.now() - lastStartTime) / (1000 * 60 * 60 * 24));
    if (streak > maxStreak) maxStreak = streak;
  });
  return maxStreak;
}

export async function checkBadgeEligibility(userId) {
  if (!userId) return null;

  try {
    const maxStreak = await getMaxStreak(userId);
    if (maxStreak === 0) return null;

    // 2. Check which badges are eligible
    const newlyUnlocked = [];
    for (const badge of BADGE_LEVELS) {
      if (maxStreak >= badge.requirement) {
        const badgeRef = doc(db, `users/${userId}/achievements`, badge.id);
        const badgeSnap = await getDoc(badgeRef);

        if (!badgeSnap.exists()) {
          // Unlock badge
          await setDoc(badgeRef, {
            ...badge,
            unlockedAt: serverTimestamp(),
            status: "unlocked"
          });
          newlyUnlocked.push(badge);
        }
      }
    }

    return newlyUnlocked;
  } catch (err) {
    console.error("Gamification error:", err);
    return null;
  }
}
