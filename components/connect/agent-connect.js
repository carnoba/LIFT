"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { ArrowUpRight, Check, Copy, KeyRound, Link2, Trash2, ShieldCheck, RefreshCw, FileJson, Terminal } from "lucide-react";
import { useSessionStore } from "@/lib/store";
import { readLocal, writeLocal, removeLocal } from "@/lib/local-store";
import { buildAgentContext } from "@/lib/agent-context";
import {
  PERMISSION_DEFS,
  defaultPermissions,
  readPermissions,
  writePermissions,
  generateToken,
  readToken,
  writeToken,
  clearToken,
  filterContext,
} from "@/lib/permissions";
import { buildMcpConfigs } from "@/lib/mcp-config";
import { buildUserContext } from "@/lib/user-context";
import { idbGetScans } from "@/lib/idb-cache";
import { scansCol, fetchLegacyScans, connectionDoc, mergeScans } from "@/lib/cloud-sync";
import { syncNow } from "@/lib/sync-client";
import { ELITE_COACH_SKILL } from "@/lib/elite-coach-skill";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where, doc, setDoc, deleteDoc, serverTimestamp, getDoc } from "firebase/firestore";

const ByokCoach = dynamic(() => import("@/components/coach/byok-coach"), { ssr: false });

const PROVIDERS = ["OpenAI", "Anthropic", "DeepSeek", "OpenRouter"];

const AI_TARGETS = [
  { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/", supportsPrompt: true },
  { id: "claude", name: "Claude", url: "https://claude.ai/new", supportsPrompt: true },
  { id: "deepseek", name: "DeepSeek", url: "https://chat.deepseek.com/", supportsPrompt: false },
  { id: "gemini", name: "Gemini", url: "https://gemini.google.com/app", supportsPrompt: false },
];

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

export default function AgentConnect() {
  const { user } = useSessionStore();
  const [scans, setScans] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [goal, setGoal] = useState("Structure");
  const [byok, setByok] = useState(null);
  const [provider, setProvider] = useState("OpenAI");
  const [apiKey, setApiKey] = useState("");
  const [copied, setCopied] = useState("");
  const [saved, setSaved] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [origin, setOrigin] = useState("");
  const [permissions, setPermissions] = useState(defaultPermissions);
  const [token, setToken] = useState(null);
  const [mcpTab, setMcpTab] = useState("claude-code");
  const [coachOpen, setCoachOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    setOrigin(window.location.origin);
    setGoal(readLocal("goal", "Structure"));
    setPermissions(readPermissions());
    setToken(readToken());
    setByok(readLocal("byok", null));
    idbGetScans(null).then(setScans);
    setRoutines(readLocal("habits", []));
  }, []);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const [scanSnap, habitSnap, legacy] = await Promise.all([
          getDocs(scansCol(user.uid)),
          getDocs(query(collection(db, `users/${user.uid}/routines`))),
          fetchLegacyScans(user.uid),
        ]);
        const remoteScans = scanSnap.docs.map((d) => ({ id: d.id, ...d.data() })).concat(legacy);
        const local = await idbGetScans(user.uid);
        const merged = mergeScans(remoteScans, local);
        if (merged.length) setScans(merged);
        setRoutines(habitSnap.docs.map((d) => ({ id: d.id, ...d.data() })));

        // Restore the sync key and permissions across devices.
        const conn = await getDoc(connectionDoc(user.uid));
        if (conn.exists()) {
          const data = conn.data();
          if (data.token) { setToken(data.token); writeToken(data.token); }
          if (data.permissions) { setPermissions(data.permissions); writePermissions(data.permissions); }
        }
      } catch (e) {
        console.error("Connect load error:", e);
      }
    })();
  }, [user]);

  const userContext = useMemo(() => buildUserContext(scans, routines), [scans, routines]);

  const markdown = useMemo(() => {
    if (!mounted) return "Loading context...";
    const raw = scans[0] || null;
    return buildAgentContext({ scan: raw, goal, routines }).markdown;
  }, [mounted, scans, goal, routines]);

  const syncUrl = origin ? `${origin}/api/context` : "";

  const configs = useMemo(
    () => buildMcpConfigs(origin || "http://localhost:3000", token || "GENERATE_A_SYNC_KEY_FIRST"),
    [origin, token]
  );
  const activeConfig = configs.find((c) => c.id === mcpTab) || configs[0];

  const directPrompt = useMemo(() => {
    const permitted = filterContext(userContext, permissions);
    return [
      ELITE_COACH_SKILL,
      "",
      "## Permitted L1FT data",
      "```json",
      JSON.stringify(permitted, null, 2),
      "```",
      "",
      "## Live sync",
      syncUrl
        ? `Live endpoint: ${syncUrl} (Authorization: Bearer <sync key from Connect>)`
        : "Generate a sync key in L1FT Connect to enable live sync.",
    ].join("\n");
  }, [userContext, permissions, syncUrl]);

  const flash = (key) => {
    setCopied(key);
    setTimeout(() => setCopied(""), 1600);
  };

  const regenerate = (perms = permissions) => {
    const next = generateToken(perms, userContext);
    setToken(next);
    writeToken(next);
    syncNow(next, userContext);
    if (user) {
      setDoc(
        connectionDoc(user.uid),
        { token: next, permissions: perms, context: filterContext(userContext, perms), updatedAt: serverTimestamp() },
        { merge: true }
      ).catch((e) => console.error("Token save error:", e));
    }
    return next;
  };

  const togglePermission = (key) => {
    const def = PERMISSION_DEFS.find((p) => p.key === key);
    if (def?.required) return;
    const next = { ...permissions, [key]: !permissions[key] };
    setPermissions(next);
    writePermissions(next);
    if (token) regenerate(next);
  };

  const revoke = async () => {
    if (token) {
      try {
        await fetch("/api/mcp", { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      } catch {}
    }
    clearToken();
    setToken(null);
    if (user) deleteDoc(connectionDoc(user.uid)).catch(() => {});
  };

  const launchAI = async (target) => {
    if (target.supportsPrompt && directPrompt.length < 7000) {
      window.open(`${target.url}?q=${encodeURIComponent(directPrompt)}`, "_blank", "noopener");
      return;
    }
    const ok = await copyText(directPrompt);
    window.open(target.url, "_blank", "noopener");
    flash(ok ? `copied-${target.id}` : "");
  };

  const saveKey = (e) => {
    e.preventDefault();
    if (!apiKey.trim()) return;
    const value = { provider, key: apiKey.trim() };
    writeLocal("byok", value);
    setByok(value);
    setApiKey("");
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  };

  const removeKey = () => {
    removeLocal("byok");
    setByok(null);
  };

  return (
    <div className="w-full max-w-6xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <div className="border-b border-line pb-8 mb-10">
          <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-3">Agent Connect</p>
          <h1 className="font-display text-4xl md:text-6xl text-ink tracking-[-0.02em] leading-[0.98]">
            Connect with your <span className="italic text-bronze">personal AI.</span>
          </h1>
          <p className="text-ink-soft text-base mt-4 max-w-2xl leading-relaxed">
            One sync key, granular permissions, and a real MCP server. Your coach skill loads
            automatically in Claude, OpenCode, Cursor, Windsurf and any agent that speaks MCP.
          </p>
        </div>

        {/* Permissions + key */}
        <section className="bg-card border border-line rounded-2xl p-6 md:p-8 mb-5" aria-label="Data permissions">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-5 mb-5">
            <div>
              <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft mb-2">Connection permissions</p>
              <h2 className="font-display text-2xl text-ink tracking-[-0.01em]">You decide what agents can read.</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => regenerate()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" /> {token ? "Regenerate key" : "Generate sync key"}
              </button>
              {token && (
                <button
                  onClick={revoke}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-crimson/30 text-crimson font-mono text-sm uppercase tracking-[0.06em] hover:bg-crimson/5 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Revoke
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10">
            {PERMISSION_DEFS.map((perm) => (
              <label key={perm.key} className="flex items-start gap-3 py-3 border-b border-line last:border-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!permissions[perm.key]}
                  disabled={perm.required}
                  onChange={() => togglePermission(perm.key)}
                  className="mt-1 w-4 h-4 accent-[#1B3B2B]"
                />
                <span>
                  <span className="block text-sm font-medium text-ink">
                    {perm.label}
                    {perm.required && <span className="ml-2 font-mono text-sm text-ink-soft">required</span>}
                  </span>
                  <span className="block text-sm text-ink-soft mt-0.5 leading-relaxed">{perm.detail}</span>
                </span>
              </label>
            ))}
          </div>

          <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3 border-t border-line pt-5">
            <ShieldCheck className="w-4 h-4 text-bronze shrink-0" />
            <p className="text-sm text-ink-soft flex-1">
              Raw photos are never exposed to agents. {token ? "Sync key active - keep it private." : "Generate a key to connect an agent."}
            </p>
            {token && (
              <button
                onClick={async () => { if (await copyText(token)) flash("token"); }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
              >
                {copied === "token" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied === "token" ? "Copied" : "Copy sync key"}
              </button>
            )}
          </div>
          {token && (
            <p className="mt-3 font-mono text-sm text-ink-soft break-all bg-canvas border border-line rounded-lg px-3 py-2">
              {token.slice(0, 48)}…{token.slice(-20)}
            </p>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* MCP configs */}
          <section className="lg:col-span-7 bg-card border border-line rounded-2xl p-6 md:p-8">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft mb-2">MCP server</p>
                <h2 className="font-display text-2xl text-ink tracking-[-0.01em]">One-click configs</h2>
              </div>
              <Terminal className="w-5 h-5 text-bronze" />
            </div>

            <div className="flex flex-wrap gap-2 mb-5">
              {configs.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setMcpTab(c.id)}
                  aria-pressed={mcpTab === c.id}
                  className={`px-3.5 py-2 rounded-full font-mono text-sm border transition-colors ${
                    mcpTab === c.id ? "bg-forest text-white border-forest" : "bg-canvas text-ink-soft border-line hover:border-line-strong"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 mb-2">
              <p className="font-mono text-sm text-ink-soft">{activeConfig.file}</p>
              <button
                onClick={async () => { if (await copyText(JSON.stringify(activeConfig.config, null, 2))) flash("config"); }}
                className="inline-flex items-center gap-2 font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink"
              >
                {copied === "config" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied === "config" ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="bg-canvas border border-line rounded-xl p-5 font-mono text-sm leading-relaxed text-ink overflow-auto max-h-[300px]">
              {JSON.stringify(activeConfig.config, null, 2)}
            </pre>

            <div className="mt-5 border-t border-line pt-5">
              <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft mb-2">Or from the terminal</p>
              <code className="block bg-canvas border border-line rounded-lg p-3 font-mono text-sm break-all text-ink">
                claude mcp add --transport http l1ft {origin || "http://localhost:3000"}/api/mcp --header &quot;Authorization: Bearer &lt;sync-key&gt;&quot;
              </code>
            </div>
          </section>

          {/* Direct AI + BYOK */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <section className="bg-card border border-line rounded-2xl p-6 md:p-8">
              <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft mb-2">Direct connect</p>
              <h2 className="font-display text-2xl text-ink tracking-[-0.01em] mb-4">Open in your AI</h2>
              <p className="text-sm text-ink-soft leading-relaxed mb-5">
                Bundles the Elite Coach Skill, your permitted data and the live sync URL.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {AI_TARGETS.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => launchAI(a)}
                    className="group flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl border border-line bg-canvas text-left hover:border-line-strong transition-colors"
                  >
                    <span className="font-mono text-sm text-ink truncate">{a.name}</span>
                    {copied === `copied-${a.id}` ? <Check className="w-3.5 h-3.5 text-forest" /> : <ArrowUpRight className="w-3.5 h-3.5 text-bronze group-hover:translate-x-0.5 transition-transform" />}
                  </button>
                ))}
              </div>
              <button
                onClick={async () => { if (await copyText(directPrompt)) flash("prompt"); }}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
              >
                {copied === "prompt" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied === "prompt" ? "Copied" : "Copy full prompt"}
              </button>
              <p className="text-sm text-ink-soft mt-3 leading-relaxed">
                DeepSeek and Gemini have no prompt parameter, so the prompt is copied first.
              </p>
            </section>

            <section className="bg-card border border-line rounded-2xl p-6 md:p-8">
              <div className="flex items-center gap-2 mb-2">
                <KeyRound className="w-4 h-4 text-bronze" />
                <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Optional BYOK</p>
              </div>
              <p className="text-sm text-ink-soft leading-relaxed mb-4">
                In-app coaching with your own key. Stored only in this browser.
              </p>
              <form onSubmit={saveKey} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {PROVIDERS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setProvider(p)}
                      className={`px-3 py-2.5 rounded-lg border font-mono text-sm transition-colors ${
                        provider === p ? "bg-forest text-white border-forest" : "bg-canvas text-ink-soft border-line hover:border-line-strong"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Paste API key"
                  autoComplete="off"
                  className="w-full bg-canvas border border-line rounded-xl px-4 py-3 text-sm text-ink placeholder:text-ink-soft/70 focus:outline-none focus:border-line-strong"
                />
                <button
                  type="submit"
                  disabled={!apiKey.trim()}
                  className="w-full py-3 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] disabled:opacity-40 transition-colors"
                >
                  {saved ? "Saved" : "Save key locally"}
                </button>
              </form>
              <button
                onClick={() => setCoachOpen(true)}
                className="mt-3 w-full py-3 rounded-full border border-forest/30 text-forest font-mono text-sm uppercase tracking-[0.06em] hover:bg-forest/5 transition-colors"
              >
                Launch In-App Coach
              </button>
              {byok?.key && (
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
                  <span className="font-mono text-sm text-ink-soft">
                    {byok.provider} · ····{String(byok.key).slice(-4)}
                  </span>
                  <button onClick={removeKey} className="inline-flex items-center gap-1.5 font-mono text-sm uppercase text-crimson hover:underline">
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
              )}
            </section>
          </div>

          {/* Endpoint docs */}
          <section className="lg:col-span-12 bg-card border border-line rounded-2xl p-6 md:p-8">
            <div className="flex items-end justify-between gap-4 border-b border-line pb-5 mb-5">
              <div>
                <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft mb-2">For coding agents</p>
                <h2 className="font-display text-2xl md:text-3xl text-ink tracking-[-0.01em]">Fetch context, push routines back.</h2>
              </div>
              <span className="hidden md:block font-mono text-sm text-bronze">JSON + MCP</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft mb-2 flex items-center gap-2"><Link2 className="w-3.5 h-3.5" /> Fetch with your key</p>
                <pre className="bg-canvas border border-line rounded-xl p-4 font-mono text-sm leading-relaxed text-ink overflow-x-auto whitespace-pre-wrap break-all">{`curl "${syncUrl || `${origin || "http://localhost:3000"}/api/context`}" \\
  -H "Authorization: Bearer <sync-key>"`}</pre>
              </div>
              <div>
                <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft mb-2 flex items-center gap-2"><FileJson className="w-3.5 h-3.5" /> Push a routine</p>
                <pre className="bg-canvas border border-line rounded-xl p-4 font-mono text-sm leading-relaxed text-ink overflow-x-auto whitespace-pre-wrap">{`curl -X POST ${origin || "http://localhost:3000"}/api/context \\
  -H "Content-Type: application/json" \\
  -d '{"token":"<sync-key>",
       "routines":[{"name":"Neck reset","days":7}]}'`}</pre>
              </div>
            </div>
            <p className="text-sm text-ink-soft mt-4 leading-relaxed">
              The Elite Coach Skill is served at <code className="font-mono">/SKILL.md</code>, through the MCP prompt
              <code className="font-mono"> elite-coach-skill</code> and the <code className="font-mono">l1ft://skill/elite-coach</code> resource.
              Tokens are stateless and carry only the slices you allowed; revoking rotates access on the running server.
            </p>
            <details className="mt-4">
              <summary className="cursor-pointer font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink">
                Preview context markdown
              </summary>
              <pre className="mt-3 bg-canvas border border-line rounded-xl p-4 font-mono text-sm leading-relaxed text-ink whitespace-pre-wrap max-h-[260px] overflow-y-auto">
                {markdown}
              </pre>
            </details>
          </section>
        </div>
      </motion.div>
      <ByokCoach open={coachOpen} onClose={() => setCoachOpen(false)} />
    </div>
  );
}
