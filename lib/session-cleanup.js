import { removeLocal } from "./local-store";
import { idbClearScans } from "./idb-cache";

const SENSITIVE_KEYS = [
  "byok",
  "syncToken",
  "permissions",
  "coachPermissions",
  "coachChats",
  "communityChallengesLocal",
  "communityParticipantDeltas",
];

// Clears cached keys and session state so a shared device never leaks
// credentials or chats between accounts.
export async function clearSensitiveSession(uid) {
  for (const key of SENSITIVE_KEYS) removeLocal(key);
  if (uid) {
    try {
      await idbClearScans(uid);
    } catch {
      /* best effort */
    }
  }
}
