import fs from "node:fs";
import path from "node:path";

const STORE_PATH = path.join(process.cwd(), ".l1ft-sync-store.json");

function load() {
  if (globalThis.__l1ftSyncStore && globalThis.__l1ftRevokedTokens) {
    return { store: globalThis.__l1ftSyncStore, revoked: globalThis.__l1ftRevokedTokens };
  }
  let data = { tokens: {}, revoked: [] };
  try {
    data = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
  } catch {
    /* first run */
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

export function persistSync() {
  const { store, revoked } = load();
  try {
    fs.writeFileSync(
      STORE_PATH,
      JSON.stringify({ tokens: Object.fromEntries(store), revoked: [...revoked] }, null, 2)
    );
  } catch (e) {
    console.error("Sync store persist failed:", e.message);
  }
}
