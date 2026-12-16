import { NextResponse } from "next/server";
import { decodeToken } from "@/lib/permissions";
import { syncStore, revokedTokens, persistSync } from "@/lib/server-sync";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { token, context, permissions } = body || {};
  const payload = decodeToken(token);
  if (!payload) {
    return NextResponse.json({ error: "Invalid connection token." }, { status: 401 });
  }
  if (revokedTokens().has(payload.n)) {
    return NextResponse.json({ error: "This sync key was revoked." }, { status: 401 });
  }

  const store = syncStore();
  const entry = store.get(payload.n) || {
    context: { ...(payload.c || {}) },
    permissions: payload.p || {},
  };

  if (context && typeof context === "object" && !Array.isArray(context)) {
    entry.context = { ...entry.context, ...context };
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
