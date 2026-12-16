import { readPermissions, filterContext } from "./permissions";
import { auth, db } from "./firebase";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";

let mirrorTimer;

// Best-effort push of permitted data to the running MCP server so connected
// agents see live scans/routines without regenerating the sync key.
export async function syncNow(token, partialContext) {
  if (!token || typeof window === "undefined" || !partialContext) return;
  const permissions = readPermissions();
  const filtered = filterContext(partialContext, permissions);
  delete filtered.privacy;
  if (!Object.keys(filtered).length) return;
  try {
    // Durable mirror for signed-in users (the live MCP store is server-side).
    if (auth.currentUser) {
      clearTimeout(mirrorTimer);
      mirrorTimer = setTimeout(() => {
        setDoc(doc(db, `users/${auth.currentUser.uid}/settings`, "connection"), { context: filtered, permissions, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
      }, 800);
    }

    await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, context: filtered, permissions }),
      keepalive: true,
    });
  } catch {
    /* sync is best-effort; the token snapshot remains the fallback */
  }
}
