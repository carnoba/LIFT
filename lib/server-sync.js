import fs from "node:fs";
import path from "node:path";

// Vercel serverless filesystems are read-only except /tmp.
const STORE_PATH = process.env.VERCEL
  ? "/tmp/.l1ft-sync-store.json"
  : path.join(process.cwd(), ".l1ft-sync-store.json");

function load() {
  if (globalThis.__l1ftSyncStore && globalThis.__l1ftRevokedTokens) {
    return { store: globalThis.__l1ftSyncStore, revoked: globalThis.__l1ftRevokedTokens };
  }
  let data = { tokens: {}, revoked: [] };
  try {
    data = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
  } catch {
    /* first run or read-only filesystem */
  }
  globalThis.__l1ftSyncStore = new Map(Object.entries(data.tokens || {}));
  globalThis.__l1ftRevokedTokens = new Set(data.revoked || []);
  return { store: globalThis.__l1ftSyncStore, revoked: globalThis.__l1ftRevokedTokens };
}

export function syncStore() {
  return load().store;
}

export function revokedTokens() {
  return load().revoked;
}

// Token state is the baseline; fresher live updates from this instance overlay it.
export function resolveTokenState(payload) {
  const live = syncStore().get(payload?.n);
  const fresh = !!(live && (live.updatedAt || 0) >= (payload?.iat || 0));
  return {
    permissions: fresh ? { ...(payload.p || {}), ...(live.permissions || {}) } : (payload.p || {}),
    context: fresh ? { ...(payload.c || {}), ...(live.context || {}) } : (payload.c || {}),
    live: fresh,
    updatedAt: fresh ? live.updatedAt : payload?.iat || null,
  };
}

export function persistSync() {
  const { store, revoked } = load();
  try {
    fs.writeFileSync(
      STORE_PATH,
      JSON.stringify({ tokens: Object.fromEntries(store), revoked: [...revoked] }, null, 2)
    );
  } catch (e) {
    // EROFS etc. must never crash a request.
    console.warn("Sync store persist skipped:", e?.code || e?.message);
  }
}
