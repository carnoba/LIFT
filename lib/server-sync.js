// Shared per-process state for the stateless MCP server.
// shortcut: in-memory state is per server instance. Upgrade to Redis/Firestore
// admin when deploying multi-instance.
export function syncStore() {
  if (!globalThis.__l1ftSyncStore) globalThis.__l1ftSyncStore = new Map();
  return globalThis.__l1ftSyncStore;
}

export function revokedTokens() {
  if (!globalThis.__l1ftRevokedTokens) globalThis.__l1ftRevokedTokens = new Set();
  return globalThis.__l1ftRevokedTokens;
}
