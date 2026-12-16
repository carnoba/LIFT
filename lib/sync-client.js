import { readPermissions, filterContext } from "./permissions";

// Best-effort push of permitted data to the running MCP server so connected
// agents see live scans/routines without regenerating the sync key.
export async function syncNow(token, partialContext) {
  if (!token || typeof window === "undefined" || !partialContext) return;
  const permissions = readPermissions();
  const filtered = filterContext(partialContext, permissions);
  delete filtered.privacy;
  if (!Object.keys(filtered).length) return;
  try {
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
