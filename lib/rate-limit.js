import { NextResponse } from "next/server";

// Sliding-window limiter kept per server instance.
const buckets = () => {
  if (!globalThis.__l1ftRateBuckets) globalThis.__l1ftRateBuckets = new Map();
  return globalThis.__l1ftRateBuckets;
};

export function rateLimit(key, { limit, windowMs }) {
  if (!key) return { ok: true, remaining: limit };
  const now = Date.now();
  const store = buckets();
  const hits = (store.get(key) || []).filter((t) => now - t < windowMs);

  if (hits.length >= limit) {
    store.set(key, hits);
    return { ok: false, retryAfter: Math.max(1, Math.ceil((windowMs - (now - hits[0])) / 1000)) };
  }

  hits.push(now);
  store.set(key, hits);
  // Memory guard for long-running instances.
  if (store.size > 5000) store.clear();
  return { ok: true, remaining: limit - hits.length };
}

export function clientKey(request, scope = "ip") {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  return `${scope}:${ip}`;
}

export const rateLimitedResponse = (retryAfter) =>
  NextResponse.json(
    { error: "Too many requests." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );

export const tooLargeResponse = () =>
  NextResponse.json({ error: "Payload too large (max 100 KB)." }, { status: 413 });

// Reads and caps a JSON body without ever buffering an unbounded request.
export async function readJsonCapped(request, maxBytes = 100 * 1024) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes) return { tooLarge: true };
  try {
    const text = await request.text();
    if (text.length > maxBytes) return { tooLarge: true };
    return { body: JSON.parse(text || "{}") };
  } catch {
    return { invalid: true };
  }
}

// Applies an IP limiter and, when a token nonce is available, a token limiter.
export function enforceLimits(request, { scope, limit, windowMs, tokenNonce }) {
  const ip = rateLimit(clientKey(request, scope), { limit, windowMs });
  if (!ip.ok) return ip;
  if (tokenNonce) {
    const tok = rateLimit(`${scope}:token:${tokenNonce}`, { limit, windowMs });
    if (!tok.ok) return tok;
  }
  return ip;
}
