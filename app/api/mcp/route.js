import { NextResponse } from "next/server";
import { ELITE_COACH_SKILL } from "@/lib/elite-coach-skill";
import { decodeToken } from "@/lib/permissions";

// shortcut: revocation is in-memory, per server instance. Upgrade to a shared
// store (Redis/Firestore admin) when deploying multi-instance.
const revoked = new Set();
const sessions = new Map();

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

const json = (id, result, extra = {}) =>
  NextResponse.json({ jsonrpc: "2.0", id, result }, { headers: { ...CORS, ...extra } });

const rpcError = (id, code, message) =>
  NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { headers: CORS });

const toolResult = (payload, isError = false) => ({
  content: [{ type: "text", text: typeof payload === "string" ? payload : JSON.stringify(payload, null, 2) }],
  ...(typeof payload === "object" && !isError ? { structuredContent: payload } : {}),
  isError,
});

const TOOLS = [
  {
    name: "get_latest_scan",
    description: "Latest facial and posture scan metrics (requires the latest-scan permission).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_full_track_record",
    description: "All saved scans and longitudinal deltas (requires the history permission).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "get_routines",
    description: "Active routines, timer logs and streaks (requires the routines permission).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "log_routine_progress",
    description: "Log progress for a routine in this session (requires the routines permission).",
    inputSchema: {
      type: "object",
      properties: {
        routine: { type: "string", description: "Routine name" },
        minutes: { type: "number", description: "Minutes completed" },
        note: { type: "string" },
      },
      required: ["routine"],
    },
  },
  {
    name: "create_routine",
    description: "Create a routine in this session (requires the routines permission).",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        focus: { type: "string" },
        duration: { type: "number", description: "Days" },
        tasks: { type: "array", items: { type: "string" } },
      },
      required: ["name"],
    },
  },
];

function authPayload(request) {
  const header = request.headers.get("authorization") || "";
  const token = header.replace(/^Bearer\s+/i, "").trim() || new URL(request.url).searchParams.get("token");
  const payload = decodeToken(token);
  if (!payload) return { token, payload: null, revoked: false };
  return { token, payload, revoked: revoked.has(payload.n) };
}

function sessionOf(payload) {
  const key = payload.n;
  if (!sessions.has(key)) {
    sessions.set(key, { routines: payload.c?.routines?.list || [], logs: [] });
  }
  return sessions.get(key);
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(request) {
  return NextResponse.json(
    { error: "MCP uses Streamable HTTP via POST. This endpoint does not offer an SSE stream." },
    { status: 405, headers: { ...CORS, Allow: "POST, DELETE, OPTIONS" } }
  );
}

export async function DELETE(request) {
  const { payload } = authPayload(request);
  if (!payload) return NextResponse.json({ error: "Invalid connection token." }, { status: 401, headers: CORS });
  revoked.add(payload.n);
  sessions.delete(payload.n);
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }

  if (Array.isArray(body)) return rpcError(null, -32600, "Batch requests are not supported");
  const { id, method, params } = body || {};
  if (!method) return rpcError(id, -32600, "Invalid request");

  if (method.startsWith("notifications/")) {
    return new NextResponse(null, { status: 202, headers: CORS });
  }

  if (method === "initialize") {
    return json(id, {
      protocolVersion: params?.protocolVersion || "2025-03-26",
      capabilities: { tools: {}, prompts: {}, resources: {} },
      serverInfo: { name: "l1ft", title: "L1FT Coach", version: "1.0.0" },
      instructions:
        "You are connected to L1FT, a private facial and posture analysis tool. Load the elite-coach-skill prompt or l1ft://skill/elite-coach resource before advising. Only the data slices the user permitted are available. Never ask for photos.",
    });
  }

  const { payload, revoked: isRevoked } = authPayload(request);
  if (!payload || isRevoked) return rpcError(id, -32001, "Unauthorized: missing, invalid or revoked L1FT connection token");

  if (method === "ping") return json(id, {});

  if (method === "tools/list") return json(id, { tools: TOOLS });

  if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments || {};
    const p = payload.p || {};
    const c = payload.c || {};
    const denied = (msg) => json(id, { ...toolResult(msg, true) });

    if (name === "get_latest_scan") {
      if (!p.latestScan) return denied("Permission denied: enable latest scan metrics in L1FT Connect.");
      if (!c.latestScan) return denied("No latest scan is available in this connection. Re-generate the sync key after saving a scan.");
      return json(id, toolResult(c.latestScan));
    }
    if (name === "get_full_track_record") {
      if (!p.history) return denied("Permission denied: enable the historical track record in L1FT Connect.");
      return json(id, toolResult(c.history || []));
    }
    if (name === "get_routines") {
      if (!p.routines) return denied("Permission denied: enable routines in L1FT Connect.");
      return json(id, toolResult(sessionOf(payload).routines));
    }
    if (name === "log_routine_progress") {
      if (!p.routines) return denied("Permission denied: enable routines in L1FT Connect.");
      const session = sessionOf(payload);
      const entry = { routine: args.routine, minutes: args.minutes ?? null, note: args.note ?? "", at: new Date().toISOString() };
      session.logs.push(entry);
      return json(id, toolResult({ logged: entry, sessionLogs: session.logs.length }));
    }
    if (name === "create_routine") {
      if (!p.routines) return denied("Permission denied: enable routines in L1FT Connect.");
      const session = sessionOf(payload);
      const routine = {
        name: args.name,
        focus: args.focus || "Structure",
        duration: args.duration || 28,
        tasks: Array.isArray(args.tasks) ? args.tasks : [],
        createdBy: "agent",
        at: new Date().toISOString(),
      };
      session.routines.push(routine);
      return json(id, toolResult({ created: routine, note: "Session-only. Apply it in L1FT to persist." }));
    }
    return rpcError(id, -32602, `Unknown tool: ${name}`);
  }

  if (method === "prompts/list") {
    return json(id, {
      prompts: [
        {
          name: "elite-coach-skill",
          title: "Elite Biometric & Performance Coach",
          description: "Load the L1FT coach skill with the user's permitted context.",
        },
      ],
    });
  }

  if (method === "prompts/get") {
    const name = params?.name;
    if (name !== "elite-coach-skill") return rpcError(id, -32602, `Unknown prompt: ${name}`);
    return json(id, {
      description: "Elite coach skill + permitted L1FT context",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `${ELITE_COACH_SKILL}\n\n## Your L1FT context\n\n\`\`\`json\n${JSON.stringify({ permissions: payload.p, context: payload.c }, null, 2)}\n\`\`\``,
          },
        },
      ],
    });
  }

  if (method === "resources/list") {
    return json(id, {
      resources: [
        { uri: "l1ft://skill/elite-coach", name: "Elite Coach Skill", mimeType: "text/markdown" },
        { uri: "l1ft://context", name: "Permitted L1FT context", mimeType: "application/json" },
      ],
    });
  }

  if (method === "resources/read") {
    const uri = params?.uri;
    if (uri === "l1ft://skill/elite-coach") {
      return json(id, { contents: [{ uri, mimeType: "text/markdown", text: ELITE_COACH_SKILL }] });
    }
    if (uri === "l1ft://context") {
      return json(id, {
        contents: [{ uri, mimeType: "application/json", text: JSON.stringify({ permissions: payload.p, context: payload.c }, null, 2) }],
      });
    }
    return rpcError(id, -32602, `Unknown resource: ${uri}`);
  }

  return rpcError(id, -32601, `Method not found: ${method}`);
}
