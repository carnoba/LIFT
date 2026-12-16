import { NextResponse } from "next/server";
import { decodeToken } from "@/lib/permissions";
import { syncStore, revokedTokens, persistSync } from "@/lib/server-sync";
import { safeEqual } from "@/lib/secure-compare";
import { enforceLimits, rateLimitedResponse, tooLargeResponse, readJsonCapped } from "@/lib/rate-limit";
import { sanitizeText, sanitizeList } from "@/lib/sanitize";

export async function POST(request) {
  const parsed = await readJsonCapped(request, 100 * 1024);
  if (parsed.tooLarge) return tooLargeResponse();
  if (parsed.invalid) return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });

  const { token, context, permissions } = parsed.body || {};
  const payload = decodeToken(token);
  if (!payload) {
    return NextResponse.json({ error: "Invalid connection token." }, { status: 401 });
  }
  if (revokedTokens().has(payload.n)) {
    return NextResponse.json({ error: "This sync key was revoked." }, { status: 401 });
  }

  const limits = enforceLimits(request, { scope: "sync", limit: 30, windowMs: 60_000, tokenNonce: payload.n });
  if (!limits.ok) return rateLimitedResponse(limits.retryAfter);

  const store = syncStore();
  const entry = store.get(payload.n) || {
    context: { ...(payload.c || {}) },
    permissions: payload.p || {},
    token,
  };

  // Constant-time verification once this sync key is registered on the instance.
  if (entry.token && !safeEqual(token, entry.token)) {
    return NextResponse.json({ error: "Invalid connection token." }, { status: 401 });
  }
  entry.token = token;

  if (context && typeof context === "object" && !Array.isArray(context)) {
    const clean = { ...context };
    if (Array.isArray(clean.routines)) {
      clean.routines = clean.routines.slice(0, 50).map((r) => ({
        ...r,
        name: sanitizeText(r.name, 80),
        tasks: sanitizeList(r.tasks, 10, 120),
      }));
    }
    entry.context = { ...entry.context, ...clean };
  }
  if (permissions && typeof permissions === "object") {
    entry.permissions = { ...entry.permissions, ...permissions };
  }
  entry.updatedAt = Date.now();
  store.set(payload.n, entry);
  persistSync();

  return NextResponse.json({
    ok: true,
    slices: Object.keys(entry.context),
    permissions: entry.permissions,
    updatedAt: new Date(entry.updatedAt).toISOString(),
  });
}

export async function GET() {
  return NextResponse.json({ usage: "POST { token, context, permissions } to sync permitted L1FT data." });
}
