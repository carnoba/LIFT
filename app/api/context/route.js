import { NextResponse } from "next/server";
import { ELITE_COACH_SKILL } from "@/lib/elite-coach-skill";
import { decodeToken } from "@/lib/permissions";
import { syncStore, persistSync, resolveTokenState } from "@/lib/server-sync";
import { safeEqual } from "@/lib/secure-compare";
import { enforceLimits, rateLimitedResponse, tooLargeResponse, readJsonCapped } from "@/lib/rate-limit";
import { sanitizeText, sanitizeList } from "@/lib/sanitize";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const MAX_CONTEXT_BYTES = 32 * 1024;

const SCHEMA = {
  app: "L1FT",
  schema: 1,
  generatedAt: "ISO timestamp",
  goalFocus: "Structure | Symmetry | Skin | Definition",
  latestScan: {
    date: "ISO timestamp",
    archetype: "string",
    metrics: { symmetry_balance: "string", feature_definition: "string", overall_harmony: "string" },
    scores: { symmetry: "number", jawline: "number", eyes: "number", skin: "number" },
    strengths: ["string"],
    focusAreas: ["string"],
    notes: "string",
  },
  routines: [{ name: "string", streakDays: "number", doneToday: "boolean" }],
  challenges: [{ id: "string", title: "string", progressDays: "number", totalDays: "number" }],
};

const bearer = (request) => (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();

function verify(token) {
  const payload = decodeToken(token);
  if (!payload) return { error: "Invalid connection token." };
  const entry = syncStore().get(payload.n);
  if (!entry) return { error: "Invalid connection token." };
  if (entry.token && !safeEqual(token, entry.token)) return { error: "Invalid connection token." };
  return { payload };
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("context");
  const token = bearer(request);

  const limits = enforceLimits(request, {
    scope: "context",
    limit: 60,
    windowMs: 60_000,
    tokenNonce: token ? decodeToken(token)?.n : undefined,
  });
  if (!limits.ok) return rateLimitedResponse(limits.retryAfter);

  if (token) {
    const { payload, error } = verify(token);
    if (error) {
      return NextResponse.json({ error }, { status: 401, headers: CORS });
    }
    const state = resolveTokenState(payload);
    return NextResponse.json(
      {
        ...state.context,
        permissions: state.permissions,
        skill: ELITE_COACH_SKILL,
        live: state.live,
        updatedAt: state.updatedAt ? new Date(state.updatedAt).toISOString() : null,
        generatedAt: new Date().toISOString(),
      },
      { headers: CORS }
    );
  }

  if (!raw) {
    return NextResponse.json(
      {
        name: "L1FT context endpoint",
        description:
          "Personal JSON context for coding agents. Send your sync key as a Bearer header; nothing is stored on the server.",
        usage: {
          fetch: "GET /api/context (Authorization: Bearer <sync key>)",
          share: "GET /api/context?context=<base64url JSON>",
          push: "POST /api/context { token, routines?: [...], tasks?: [...] }",
          mcp: "POST /api/mcp (JSON-RPC 2.0, Authorization: Bearer <sync key>)",
        },
        schema: SCHEMA,
        privacy: "No images, API keys, or account data are accepted or stored by this endpoint.",
      },
      { headers: CORS }
    );
  }

  if (raw.length > MAX_CONTEXT_BYTES) {
    return NextResponse.json({ error: "Context too large." }, { status: 413, headers: CORS });
  }

  try {
    const json = Buffer.from(raw, "base64url").toString("utf8");
    const context = JSON.parse(json);
    if (!context || typeof context !== "object" || Array.isArray(context)) throw new Error("bad shape");
    return NextResponse.json(context, { headers: CORS });
  } catch {
    return NextResponse.json({ error: "Invalid context payload." }, { status: 400, headers: CORS });
  }
}

export async function POST(request) {
  const parsed = await readJsonCapped(request, 100 * 1024);
  if (parsed.tooLarge) return tooLargeResponse();
  if (parsed.invalid) {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400, headers: CORS });
  }

  const { context, routines, tasks, token } = parsed.body || {};

  const limits = enforceLimits(request, {
    scope: "context",
    limit: 60,
    windowMs: 60_000,
    tokenNonce: token ? decodeToken(token)?.n : undefined,
  });
  if (!limits.ok) return rateLimitedResponse(limits.retryAfter);

  if (token) {
    const { payload, error } = verify(token);
    if (error) {
      return NextResponse.json({ error }, { status: 401, headers: CORS });
    }
    const store = syncStore();
    const state = resolveTokenState(payload);
    const entry = store.get(payload.n) || { context: state.context, permissions: state.permissions, updatedAt: Date.now() };
    entry.context = {
      ...entry.context,
      routines: [
        ...(entry.context.routines || []),
        ...(Array.isArray(routines) ? routines.slice(0, 50) : []).map((r) => ({
          ...r,
          name: sanitizeText(r.name, 80),
          tasks: sanitizeList(r.tasks, 10, 120),
        })),
      ],
      tasks: [...(entry.context.tasks || []), ...(Array.isArray(tasks) ? tasks.slice(0, 50) : [])],
      pushedAt: new Date().toISOString(),
    };
    entry.updatedAt = Date.now();
    store.set(payload.n, entry);
    persistSync();
    return NextResponse.json(
      {
        context: entry.context,
        permissions: entry.permissions,
        skill: ELITE_COACH_SKILL,
        note: "Merged into this instance's live store. Persist it by saving this response, or write routines back through the app.",
      },
      { headers: CORS }
    );
  }

  if (!context || typeof context !== "object" || Array.isArray(context)) {
    return NextResponse.json({ error: "A context object is required." }, { status: 400, headers: CORS });
  }
  if (JSON.stringify(context).length > MAX_CONTEXT_BYTES) {
    return NextResponse.json({ error: "Context too large." }, { status: 413, headers: CORS });
  }

  const merged = {
    ...context,
    routines: [...(context.routines || []), ...(Array.isArray(routines) ? routines : [])],
    tasks: [...(context.tasks || []), ...(Array.isArray(tasks) ? tasks : [])],
    pushedAt: new Date().toISOString(),
  };

  return NextResponse.json(
    {
      context: merged,
      note: "Merged in memory only. Persist it by saving this response, or write routines back through the app.",
    },
    { headers: CORS }
  );
}
