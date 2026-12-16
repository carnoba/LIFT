"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, Check, Copy, KeyRound, Link2, Trash2, FileJson } from "lucide-react";
import { useSessionStore } from "@/lib/store";
import { readLocal, writeLocal, removeLocal } from "@/lib/local-store";
import { buildAgentContext, contextUrl } from "@/lib/agent-context";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, where } from "firebase/firestore";

const PROVIDERS = ["OpenAI", "Anthropic", "DeepSeek", "OpenRouter"];

const AGENTS = [
  { name: "ChatGPT", url: "https://chatgpt.com/", note: "Paste the context or use the prefilled link." },
  { name: "Claude", url: "https://claude.ai/new", note: "Long-context friendly. Great for routine planning." },
  { name: "DeepSeek", url: "https://chat.deepseek.com/", note: "Copy the markdown, then paste it in." },
  { name: "OpenCode", url: "https://opencode.ai/", note: "Fetch /api/context from your terminal." },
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

  useEffect(() => {
    setMounted(true);
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    setGoal(readLocal("goal", "Structure"));
    setScans(readLocal("scans", []));
    setRoutines(readLocal("habits", []));
    setByok(readLocal("byok", null));

    if (!user) return;
    (async () => {
      try {
        const [scanSnap, habitSnap] = await Promise.all([
          getDocs(query(collection(db, "scans"), where("userId", "==", user.uid))),
          getDocs(query(collection(db, `users/${user.uid}/habits`))),
        ]);
        const remoteScans = scanSnap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
          _sort: d.data().timestamp?.toDate ? d.data().timestamp.toDate().getTime() : d.data().timestamp || 0,
        })).sort((a, b) => b._sort - a._sort);
        if (remoteScans.length) setScans(remoteScans);
        setRoutines(habitSnap.docs.map((d) => d.data()));
      } catch (e) {
        console.error("Connect load error:", e);
      }
    })();
  }, [user]);

  const latest = useMemo(() => {
    const list = [...scans].sort((a, b) => {
      const at = a._sortDate || a._sort || (a.timestamp?.toDate ? a.timestamp.toDate().getTime() : a.timestamp) || 0;
      const bt = b._sortDate || b._sort || (b.timestamp?.toDate ? b.timestamp.toDate().getTime() : b.timestamp) || 0;
      return bt - at;
    });
    return list[0] || null;
  }, [scans]);

  const { context, markdown } = useMemo(
    () => mounted
      ? buildAgentContext({ scan: latest, goal, routines })
      : { context: null, markdown: "Loading context..." },
    [mounted, latest, goal, routines]
  );

  const endpoint = useMemo(() => {
    if (!origin || !context) return "/api/context";
    return contextUrl(origin, context);
  }, [origin, context]);

  const flash = (key) => {
    setCopied(key);
    setTimeout(() => setCopied(""), 1600);
  };

  const copyContext = async () => {
    if (await copyText(markdown)) flash("md");
  };

  const launch = async (agent) => {
    const prompt = encodeURIComponent(markdown);
    if (agent.name === "ChatGPT") window.open(`https://chatgpt.com/?q=${prompt}`, "_blank", "noopener");
    else if (agent.name === "Claude") window.open(`https://claude.ai/new?q=${prompt}`, "_blank", "noopener");
    else {
      await copyText(markdown);
      window.open(agent.url, "_blank", "noopener");
    }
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
        <div className="border-b border-line pb-8 mb-12">
          <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-3">Agent Connect</p>
          <h1 className="font-display text-4xl md:text-6xl text-ink tracking-[-0.02em] leading-[0.98]">
            Take your analysis <span className="italic text-bronze">anywhere.</span>
          </h1>
          <p className="text-ink-soft text-base mt-4 max-w-2xl leading-relaxed">
            L1FT has no built-in chatbot. Export clean context to the agent you already
            trust, or let your coding agent pull it from a personal JSON endpoint.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Context card */}
          <div className="lg:col-span-7 bg-card border border-line rounded-2xl p-6 md:p-8">
            <div className="flex items-center justify-between mb-5">
              <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Generated context</p>
              <span className="font-mono text-sm text-bronze tabular">{latest ? "1 scan" : "no scan"}</span>
            </div>
            <pre className="bg-canvas border border-line rounded-xl p-5 overflow-x-auto font-mono text-sm leading-relaxed text-ink whitespace-pre-wrap max-h-[320px]">
              {markdown}
            </pre>
            <div className="flex flex-wrap gap-2 mt-5">
              <button
                onClick={copyContext}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-colors"
              >
                {copied === "md" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied === "md" ? "Copied" : "Copy Context Markdown"}
              </button>
              <button
                onClick={async () => { if (await copyText(endpoint)) flash("url"); }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
              >
                {copied === "url" ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                {copied === "url" ? "Copied" : "Copy Context URL"}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-6">
              {AGENTS.map((a) => (
                <button
                  key={a.name}
                  onClick={() => launch(a)}
                  title={a.note}
                  className="group flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl border border-line bg-canvas text-left hover:border-line-strong transition-colors"
                >
                  <span className="font-mono text-sm text-ink truncate">{a.name}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-bronze shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </button>
              ))}
            </div>
          </div>

          {/* BYOK */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="bg-card border border-line rounded-2xl p-6 md:p-8">
              <div className="flex items-center gap-2 mb-2">
                <KeyRound className="w-4 h-4 text-bronze" />
                <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Optional BYOK</p>
              </div>
              <p className="text-sm text-ink-soft leading-relaxed mb-5">
                Save your own key for custom agent flows. It stays in this browser only.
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
            </div>

            <div className="bg-forest text-white rounded-2xl p-6 md:p-8">
              <div className="flex items-center gap-2 mb-2">
                <FileJson className="w-4 h-4 text-white/70" />
                <p className="font-mono text-sm uppercase tracking-[0.08em] text-white/70">Personal endpoint</p>
              </div>
              <p className="text-sm text-white/75 leading-relaxed mb-4">
                Agents can fetch your context as JSON. Nothing is stored server-side.
              </p>
              <code className="block bg-black/20 rounded-lg p-3 font-mono text-sm break-all text-white/90">
                GET /api/context?context=&lt;encoded&gt;
              </code>
            </div>
          </div>

          {/* Usage */}
          <div className="lg:col-span-12 bg-card border border-line rounded-2xl p-6 md:p-8">
            <div className="flex items-end justify-between gap-4 border-b border-line pb-5 mb-5">
              <div>
                <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft mb-2">For coding agents</p>
                <h2 className="font-display text-2xl md:text-3xl text-ink tracking-[-0.01em]">Fetch once, push routines back.</h2>
              </div>
              <span className="hidden md:block font-mono text-sm text-bronze">MCP-ready JSON</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft mb-2">Fetch context</p>
                <pre className="bg-canvas border border-line rounded-xl p-4 font-mono text-sm leading-relaxed text-ink overflow-x-auto whitespace-pre-wrap break-all">{`curl "${endpoint}"`}</pre>
              </div>
              <div>
                <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft mb-2">Push a routine</p>
                <pre className="bg-canvas border border-line rounded-xl p-4 font-mono text-sm leading-relaxed text-ink overflow-x-auto whitespace-pre-wrap">{`curl -X POST ${origin || "http://localhost:3000"}/api/context \\
  -H "Content-Type: application/json" \\
  -d '{"context":{"app":"L1FT"},
       "routines":[{"name":"Neck reset","days":7}]}'`}</pre>
              </div>
            </div>
            <p className="text-sm text-ink-soft mt-4 leading-relaxed">
              Works in Claude Code, OpenCode, Cursor or any tool that can run a shell command.
              The endpoint is stateless: it merges what you send and returns it, so nothing
              personal lives on the server.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
