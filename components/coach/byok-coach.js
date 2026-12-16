"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, Send, Sparkles, Check, AlertCircle, Plus, Loader2 } from "lucide-react";
import Link from "next/link";
import { ELITE_COACH_SKILL } from "@/lib/elite-coach-skill";
import { readLocal, writeLocal } from "@/lib/local-store";
import { idbGetScans } from "@/lib/idb-cache";
import { subscribeScans, subscribeRoutines, mergeScans } from "@/lib/cloud-sync";
import { readPermissions, filterContext } from "@/lib/permissions";
import { buildUserContext } from "@/lib/user-context";
import { readToken } from "@/lib/permissions";
import { syncNow } from "@/lib/sync-client";
import Markdown from "./markdown";
import LiveMonitor from "@/components/routines/live-monitor";
import { useSessionStore } from "@/lib/store";
import { db } from "@/lib/firebase";
import { saveCloudRoutine } from "@/lib/cloud-sync";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";

const PROVIDERS = {
  OpenRouter: { url: "https://openrouter.ai/api/v1/chat/completions", model: "openai/gpt-4o-mini", style: "openai" },
  OpenAI: { url: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini", style: "openai" },
  Anthropic: { url: "https://api.anthropic.com/v1/messages", model: "claude-sonnet-4-5", style: "anthropic" },
  DeepSeek: { url: "https://api.deepseek.com/chat/completions", model: "deepseek-chat", style: "openai" },
};

const QUICK_PROMPTS = [
  "Audit my latest scan & symmetry",
  "Build a 7-day corrective routine",
  "Compare my progress across scans",
];

const ROUTINE_HINT = `

When you recommend a routine, end your reply with a fenced block exactly like:
\`\`\`apply_routine
{"name":"7-day posture reset","focus":"Posture","duration":7,"tasks":["Chin tucks x10","Doorway chest stretch 2 min"]}
\`\`\`
Keep the block valid JSON and include at most one per reply.`;

const parseRoutine = (text) => {
  const match = [...text.matchAll(/```apply_routine\s*([\s\S]*?)```/g)].pop();
  if (!match) return null;
  try {
    const r = JSON.parse(match[1]);
    if (!r?.name) return null;
    return r;
  } catch {
    return null;
  }
};

export default function ByokCoach({ open, onClose, result = null }) {
  const { user } = useSessionStore();
  const [byok, setByok] = useState(null);
  const [model, setModel] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [applied, setApplied] = useState({});
  const [mounted, setMounted] = useState(false);
  const [idbScans, setIdbScans] = useState([]);
  const [cloudScans, setCloudScans] = useState([]);
  const [cloudRoutines, setCloudRoutines] = useState([]);
  const [consent, setConsent] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setConsent(!!result); // enabled by default when opened from Results
    const saved = readLocal("byok", null);
    setByok(saved);
    setModel(saved ? PROVIDERS[saved.provider]?.model || "" : "");
    setError(null);

    idbGetScans(user?.uid || null).then(setIdbScans);
    if (user) {
      const unsubS = subscribeScans(user.uid, setCloudScans, (err) => console.warn("Coach scan sync:", err?.code || err?.message));
      const unsubR = subscribeRoutines(user.uid, setCloudRoutines, (err) => console.warn("Coach routine sync:", err?.code || err?.message));
      return () => { unsubS(); unsubR(); };
    }
    setCloudRoutines(readLocal("habits", []));
  }, [open, user, result]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const allScans = useMemo(() => {
    const base = mergeScans(cloudScans, idbScans);
    return result ? mergeScans([{ analysis: result, timestamp: Date.now() }], base) : base;
  }, [cloudScans, idbScans, result]);

  const allRoutines = useMemo(() => {
    const seen = new Set();
    return [...cloudRoutines, ...readLocal("habits", [])].filter((r) => {
      const key = (r.habitName || r.name) + "|" + (r.startDate || "");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [cloudRoutines, open]);

  const counts = useMemo(() => ({
    scans: allScans.length,
    routines: allRoutines.length,
    timerLogs: allRoutines.reduce((n, r) => n + (r.timerLog?.length || 0), 0),
    checkIns: allRoutines.reduce((n, r) => n + (r.completions?.length || 0), 0),
  }), [allScans, allRoutines]);

  const userContext = useMemo(() => {
    if (!open || !mounted) return null;
    return buildUserContext(allScans, allRoutines);
  }, [open, mounted, allScans, allRoutines]);

  const systemPrompt = useMemo(() => {
    if (!consent) {
      return `${ELITE_COACH_SKILL}${ROUTINE_HINT}\n\n## Context\nThe user has not enabled data access. Ask them to enable the consent toggle for personalized coaching.`;
    }
    const permitted = filterContext(userContext || {}, readPermissions());
    delete permitted.privacy;
    return `${ELITE_COACH_SKILL}${ROUTINE_HINT}\n\n## Permitted L1FT context\n\`\`\`json\n${JSON.stringify(permitted, null, 2)}\n\`\`\``;
  }, [userContext, consent]);

  if (!open || !mounted) return null;

  const send = async (override) => {
    const text = (override ?? input).trim();
    if (!text || loading) return;
    if (!byok?.key) {
      setError("Add an API key in Connect first, then launch the coach again.");
      return;
    }
    const cfg = PROVIDERS[byok.provider] || PROVIDERS.OpenAI;
    const nextHistory = [...messages, { role: "user", text }];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      let res;
      if (cfg.style === "anthropic") {
        res = await fetch(cfg.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": byok.key,
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true",
          },
          body: JSON.stringify({
            model: model || cfg.model,
            max_tokens: 1400,
            system: systemPrompt,
            messages: nextHistory.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.text })),
          }),
        });
      } else {
        res = await fetch(cfg.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${byok.key}` },
          body: JSON.stringify({
            model: model || cfg.model,
            temperature: 0.6,
            max_tokens: 1400,
            messages: [{ role: "system", content: systemPrompt }, ...nextHistory.map((m) => ({ role: m.role, content: m.text }))],
          }),
        });
      }

      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        throw new Error(`${res.status} ${res.statusText}${detail ? ` · ${detail.slice(0, 120)}` : ""}`);
      }
      const data = await res.json();
      const reply = (cfg.style === "anthropic" ? data.content?.[0]?.text : data.choices?.[0]?.message?.content) || "";
      if (!reply) throw new Error("The provider returned an empty reply.");
      setMessages([...nextHistory, { role: "assistant", text: reply }]);
    } catch (e) {
      setError(e.message || "The coach request failed.");
    } finally {
      setLoading(false);
    }
  };

  const applyRoutine = async (routine, index) => {
    const base = {
      habitName: routine.name,
      focus: routine.focus || "Structure",
      duration: Number(routine.duration) || 7,
      tasks: Array.isArray(routine.tasks) ? routine.tasks : [],
      relapseLog: [],
      completions: [],
      status: "Active",
    };

    // Local mirror first: applying must always succeed.
    const localEntry = { ...base, id: `local-${Date.now()}`, startDate: Date.now() };
    writeLocal("habits", [localEntry, ...readLocal("habits", [])]);

    if (user) {
      try {
        await saveCloudRoutine(user.uid, {
          ...base,
          startDate: serverTimestamp(),
          createdAt: serverTimestamp(),
          bestStreak: 0,
        });
      } catch (fbErr) {
        // Keep the local routine; permissions must not block the user.
        console.warn("Firestore routine save skipped:", fbErr?.code || fbErr?.message);
      }
    }

    const token = readToken();
    if (token) {
      const ctx = buildUserContext(localScans, readLocal("habits", []));
      syncNow(token, { routines: ctx.routines });
    }

    setApplied((prev) => ({ ...prev, [index]: true }));
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex justify-end">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-ink/45" />
      <motion.aside
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 32 }}
        role="dialog"
        aria-modal="true"
        aria-label="In-app coach"
        className="relative h-full w-full sm:w-[520px] bg-card border-l border-line flex flex-col"
      >
        <div className="p-5 md:p-6 border-b border-line flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-1">In-app coach</p>
            <h2 className="font-display text-2xl text-ink tracking-[-0.01em]">Elite coach</h2>
            <p className="font-mono text-sm text-ink-soft mt-1">
              {byok ? `${byok.provider} · ${model || PROVIDERS[byok.provider]?.model}` : "No API key saved"}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close coach"
            className="w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink-soft hover:text-ink hover:border-line-strong transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 md:px-6 pt-4">
          <label className="flex items-start gap-3 p-4 rounded-xl border border-line bg-canvas cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#1B3B2B]"
            />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-ink leading-snug">
                Allow Coach to read my scans, skin/hair audit, routines &amp; activity logs
              </span>
              <span className="flex flex-wrap gap-1.5 mt-2 font-mono text-sm text-ink-soft">
                <span className="px-2 py-0.5 rounded-full border border-line bg-card">{counts.scans} scans</span>
                <span className="px-2 py-0.5 rounded-full border border-line bg-card">{counts.routines} routines</span>
                <span className="px-2 py-0.5 rounded-full border border-line bg-card">{counts.timerLogs} timer logs</span>
                <span className="px-2 py-0.5 rounded-full border border-line bg-card">{counts.checkIns} check-ins</span>
              </span>
            </span>
          </label>
        </div>

        <div className="px-5 md:px-6 pt-4">
          <LiveMonitor compact />
        </div>

        {byok?.key && (
          <div className="px-5 md:px-6 pt-4">
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Model id"
              aria-label="Model id"
              className="w-full bg-canvas border border-line rounded-lg px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-soft/60 focus:outline-none focus:border-line-strong"
            />
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 md:px-6 py-4 space-y-4">
          {messages.length === 0 && !loading && (
            <div className="text-center py-8">
              <Sparkles className="w-6 h-6 text-bronze mx-auto mb-4" />
              <p className="text-sm text-ink-soft leading-relaxed max-w-xs mx-auto">
                {byok?.key
                  ? "Your coach reads your permitted scan history and routines, then answers with the Elite Coach Skill."
                  : "Save an OpenRouter, OpenAI, Anthropic or DeepSeek key in Connect to use the in-app coach."}
              </p>
              {!byok?.key && (
                <Link href="/connect" className="inline-flex items-center gap-1.5 mt-4 font-mono text-sm uppercase tracking-[0.06em] text-bronze hover:underline">
                  Add a key in Connect
                </Link>
              )}
            </div>
          )}

          {messages.map((m, i) => {
            const routine = m.role === "assistant" ? parseRoutine(m.text) : null;
            return (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === "user" ? "bg-forest text-white rounded-tr-sm whitespace-pre-wrap" : "bg-canvas border border-line text-ink rounded-tl-sm"
                }`}>
                  {m.role === "assistant" ? (
                    <Markdown>{m.text.replace(/```apply_routine[\s\S]*?```/g, "").trim()}</Markdown>
                  ) : (
                    m.text.replace(/```apply_routine[\s\S]*?```/g, "").trim()
                  )}
                  {routine && (applied[i] ? (
                    <Link
                      href={`/routines?routine=${encodeURIComponent(routine.name)}`}
                      className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" /> Applied - Open &amp; Monitor Routine
                    </Link>
                  ) : (
                    <button
                      onClick={() => applyRoutine(routine, i)}
                      className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-forest/30 text-forest font-mono text-sm uppercase tracking-[0.06em] hover:bg-forest/5 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" /> Apply: {routine.name}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex items-center gap-2 text-ink-soft">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="font-mono text-sm">Coach is thinking…</span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 text-crimson text-sm bg-crimson/5 border border-crimson/20 rounded-xl px-4 py-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          <div ref={bottomRef} className="h-1" />
        </div>

        <div className="p-4 md:p-5 border-t border-line">
          <div className="flex flex-wrap gap-2 mb-3">
            {QUICK_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => send(p)}
                disabled={loading || !byok?.key}
                className="px-3 py-1.5 rounded-full border border-line bg-canvas font-mono text-sm text-ink-soft hover:text-ink hover:border-line-strong disabled:opacity-50 transition-colors"
              >
                {p}
              </button>
            ))}
          </div>
          <div className="relative">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              disabled={loading}
              placeholder="Ask your coach…"
              aria-label="Message the coach"
              className="w-full bg-canvas border border-line rounded-xl py-3.5 pl-4 pr-12 text-sm text-ink placeholder:text-ink-soft/70 focus:outline-none focus:border-line-strong"
            />
            <button
              onClick={() => send()}
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="absolute right-2 top-2 w-9 h-9 rounded-lg bg-forest text-white flex items-center justify-center hover:bg-[#254D38] disabled:opacity-40 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="mt-2 font-mono text-sm text-ink-soft/70">Key stays in this browser · calls go straight to your provider</p>
        </div>
      </motion.aside>
    </div>,
    document.body
  );
}
