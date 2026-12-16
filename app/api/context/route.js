import { NextResponse } from "next/server";
import { ELITE_COACH_SKILL } from "@/lib/elite-coach-skill";
import { decodeToken } from "@/lib/permissions";
import { syncStore } from "@/lib/server-sync";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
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

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("context");
  const token = searchParams.get("token");

  if (token) {
    const payload = decodeToken(token);
    if (!payload) {
      return NextResponse.json({ error: "Invalid connection token." }, { status: 401, headers: CORS });
    }
    const live = syncStore().get(payload.n);
    return NextResponse.json(
      {
        ...(live?.context || payload.c),
        permissions: live?.permissions || payload.p,
        skill: ELITE_COACH_SKILL,
        live: !!live,
        updatedAt: live?.updatedAt ? new Date(live.updatedAt).toISOString() : null,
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
          "Personal, stateless JSON context for coding agents. The app encodes your scan summary into the URL; nothing is stored on the server.",
        usage: {
          fetch: "GET /api/context?context=<base64url JSON>",
          fetchWithPermissions: "GET /api/context?token=<L1FT sync key>",
          push: "POST /api/context { context: {...}, routines?: [...], tasks?: [...] }",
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
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400, headers: CORS });
  }

  const { context, routines, tasks, token } = body || {};

  if (token) {
    const payload = decodeToken(token);
    if (!payload) {
      return NextResponse.json({ error: "Invalid connection token." }, { status: 401, headers: CORS });
    }
    const merged = {
      ...payload.c,
      routines: [
        ...((payload.c && payload.c.routines) || []),
        ...(Array.isArray(routines) ? routines : []),
      ],
      tasks: [...(Array.isArray(tasks) ? tasks : [])],
      pushedAt: new Date().toISOString(),
    };
    return NextResponse.json(
      {
        context: merged,
        permissions: payload.p,
        skill: ELITE_COACH_SKILL,
        note: "Merged in memory only. Persist it by saving this response, or write routines back through the app.",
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
