"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { X, Send, Sparkles, Check, AlertCircle, Plus, Loader2, ChevronDown, MessageSquare, Trash2 } from "lucide-react";
import Link from "next/link";
import { ELITE_COACH_SKILL } from "@/lib/elite-coach-skill";
import { readLocal, writeLocal } from "@/lib/local-store";
import { idbGetScans } from "@/lib/idb-cache";
import { subscribeScans, subscribeRoutines, mergeScans, saveCloudRoutine } from "@/lib/cloud-sync";
import { readToken, readCoachPermissions, defaultCoachPermissions } from "@/lib/permissions";
import { buildUserContext } from "@/lib/user-context";
import { useSessionStore, useToastStore } from "@/lib/store";
import { db } from "@/lib/firebase";
import { collection, deleteDoc, doc, onSnapshot, setDoc } from "firebase/firestore";
import { deepClean } from "@/lib/deep-clean";
import { syncNow } from "@/lib/sync-client";
import Markdown from "./markdown";
import ConfirmModal from "@/components/confirm-modal";
import { addTrash, removeTrash } from "@/lib/trash-store";
import { restoreTrashItem } from "@/lib/trash-restore";
import { addTombstone, isTombstoned, TOMBSTONES } from "@/lib/tombstones";
import { sanitizeText, sanitizeList } from "@/lib/sanitize";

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

const CHAT_KEY = "coachChats";

const ROUTINE_HINT = `

When you recommend a routine, end your reply with a fenced block exactly like:
\`\`\`apply_routine
{"name":"7-day posture reset","focus":"Posture","duration":7,"tasks":["Chin tucks x10","Doorway chest stretch 2 min"]}
\`\`\`
Keep the block valid JSON and include at most one per reply.`;

const NO_ROUTINE_HINT = `

Routine recommendations are disabled by the user. Answer questions and explain findings, but do not propose new routines.`;

const parseRoutine = (text) => {
  const match = [...String(text).matchAll(/```apply_routine\s*([\s\S]*?)```/g)].pop();
  if (!match) return null;
  try {
    const r = JSON.parse(match[1]);
    return r?.name ? r : null;
  } catch {
    return null;
  }
};

const newId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const mergeThreads = (a = [], b = []) => {
  const map = new Map();
  for (const t of [...a, ...b]) {
    const prev = map.get(t.id);
    if (!prev || (t.updatedAt || 0) >= (prev.updatedAt || 0)) map.set(t.id, t);
  }
  return [...map.values()].sort((x, y) => (y.updatedAt || 0) - (x.updatedAt || 0));
};

export default function ByokCoach({ open, onClose, result = null }) {
  const { user } = useSessionStore();
  const showToast = useToastStore((s) => s.showToast);
  const [byok, setByok] = useState(null);
  const [model, setModel] = useState("");
  const [showModel, setShowModel] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [applied, setApplied] = useState({});
  const [mounted, setMounted] = useState(false);
  const [idbScans, setIdbScans] = useState([]);
  const [cloudScans, setCloudScans] = useState([]);
  const [cloudRoutines, setCloudRoutines] = useState([]);
  const [coachPerms, setCoachPerms] = useState(defaultCoachPermissions);
  const [threads, setThreads] = useState([]);
  const [cloudThreads, setCloudThreads] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [showChats, setShowChats] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const bottomRef = useRef(null);
  const migratedRef = useRef(false);
  const deletedChatIdsRef = useRef(new Set());

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const onRestore = (e) => {
      if (e.detail?.kind !== "chat") return;
      deletedChatIdsRef.current.delete(e.detail.data?.id);
      setThreads(readLocal(CHAT_KEY, []));
    };
    window.addEventListener("l1ft:restored", onRestore);
    return () => window.removeEventListener("l1ft:restored", onRestore);
  }, []);

  // Load BYOK, permissions, local threads and live account data.
  useEffect(() => {
    if (!open) return;
    const saved = readLocal("byok", null);
    setByok(saved);
    setModel(saved ? PROVIDERS[saved.provider]?.model || "" : "");
    setError(null);
    setShowChats(false);
    setShowModel(false);

    const loadPerms = () => setCoachPerms(readCoachPermissions());
    loadPerms();
    window.addEventListener("l1ft:local", loadPerms);

    setThreads(readLocal(CHAT_KEY, []));
    idbGetScans(user?.uid || null).then(setIdbScans);

    let unsubS = () => {};
    let unsubR = () => {};
    let unsubChats = () => {};
    if (user) {
      unsubS = subscribeScans(user.uid, setCloudScans, (err) => console.warn("Coach scan sync:", err?.code || err?.message));
      unsubR = subscribeRoutines(user.uid, setCloudRoutines, (err) => console.warn("Coach routine sync:", err?.code || err?.message));
      unsubChats = onSnapshot(
        collection(db, `users/${user.uid}/coachChats`),
        (snap) => setCloudThreads(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        (err) => console.warn("Coach chat sync:", err?.code || err?.message)
      );
    } else {
      setCloudThreads([]);
      setCloudRoutines(readLocal("habits", []));
    }

    return () => {
      window.removeEventListener("l1ft:local", loadPerms);
      unsubS();
      unsubR();
      unsubChats();
    };
  }, [open, user]);

  // Migrate local chats into the account once per session.
  useEffect(() => {
    if (!open || !user || migratedRef.current) return;
    const local = readLocal(CHAT_KEY, []);
    if (!local.length) return;
    migratedRef.current = true;
    (async () => {
      for (const t of local) {
        try {
          await setDoc(doc(db, `users/${user.uid}/coachChats`, t.id), deepClean(t), { merge: true });
        } catch (e) {
          console.warn("Chat migration skipped:", e?.code || e?.message);
        }
      }
    })();
  }, [open, user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeId, loading]);

  const allThreads = useMemo(
    () => mergeThreads(cloudThreads, threads).filter((t) => !deletedChatIdsRef.current.has(t.id) && !isTombstoned(TOMBSTONES.chats, t.id)),
    [cloudThreads, threads]
  );
  const active = useMemo(() => allThreads.find((t) => t.id === activeId) || null, [allThreads, activeId]);
  const messages = active?.messages || [];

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

  const userContext = useMemo(() => {
    if (!open || !mounted) return null;
    return buildUserContext(allScans, allRoutines);
  }, [open, mounted, allScans, allRoutines]);

  const contextForPrompt = useMemo(() => {
    const ctx = userContext || {};
    const out = {};
    if (coachPerms.scans) {
      if (ctx.latestScan) out.latestScan = ctx.latestScan;
      if ((ctx.history || []).length) out.history = ctx.history;
    }
    if (coachPerms.activity && (ctx.routines || []).length) out.routines = ctx.routines;
    return out;
  }, [userContext, coachPerms]);

  const systemPrompt = useMemo(
    () =>
      `${ELITE_COACH_SKILL}${coachPerms.recommendations ? ROUTINE_HINT : NO_ROUTINE_HINT}\n\n## Permitted L1FT context\n\`\`\`json\n${JSON.stringify(contextForPrompt, null, 2)}\n\`\`\``,
    [contextForPrompt, coachPerms.recommendations]
  );

  const allPermissionsOff = !coachPerms.scans && !coachPerms.activity && !coachPerms.recommendations;

  if (!open || !mounted) return null;

  const saveThread = async (thread) => {
    const next = { ...thread, updatedAt: Date.now() };
    setThreads((prev) => {
      const merged = mergeThreads([next], prev);
      writeLocal(CHAT_KEY, merged);
      return merged;
    });
    if (user) {
      try {
        await setDoc(doc(db, `users/${user.uid}/coachChats`, next.id), deepClean(next), { merge: true });
      } catch (e) {
        console.warn("Chat save skipped:", e?.code || e?.message);
      }
    }
  };

  const startNewChat = () => {
    setActiveId(null);
    setApplied({});
    setError(null);
    setShowChats(false);
  };

  const selectThread = (id) => {
    setActiveId(id);
    setApplied({});
    setError(null);
    setShowChats(false);
  };

  const deleteThread = async (id) => {
    const thread = allThreads.find((t) => t.id === id) || pendingDelete;
    setPendingDelete(null);
    // Block any in-flight snapshot or save from resurrecting this chat.
    deletedChatIdsRef.current.add(id);
    addTombstone(TOMBSTONES.chats, id);
    const next = readLocal(CHAT_KEY, []).filter((t) => t.id !== id);
    writeLocal(CHAT_KEY, next);
    setThreads(next);
    setCloudThreads((prev) => prev.filter((t) => t.id !== id));
    if (activeId === id) {
      setActiveId(null);
      setApplied({});
      setError(null);
    }
    if (user) {
      try {
        await deleteDoc(doc(db, `users/${user.uid}/coachChats`, id));
      } catch (e) {
        console.warn("Chat delete skipped:", e?.code || e?.message);
      }
    }
    const trash = await addTrash({ kind: "chat", label: thread?.title || "Coach chat", data: thread || { id, title: "Coach chat", messages: [] } });
    showToast("Chat deleted", async () => {
      await restoreTrashItem(trash);
      await removeTrash(trash.id);
      deletedChatIdsRef.current.delete(id);
      setThreads(readLocal(CHAT_KEY, []));
    });
  };

  const send = async (override) => {
    const text = sanitizeText((override ?? input).trim(), 2000);
    if (!text || loading) return;
    if (!byok?.key) {
      setError("Add an API key in Connect first, then launch the coach again.");
      return;
    }
    const cfg = PROVIDERS[byok.provider] || PROVIDERS.OpenAI;
    const base = active || {
      id: newId(),
      title: text.slice(0, 48),
      provider: byok.provider,
      model: model || cfg.model,
      messages: [],
      updatedAt: Date.now(),
    };
    const userMsg = { role: "user", text, at: Date.now() };
    const working = { ...base, provider: byok.provider, model: model || cfg.model, messages: [...base.messages, userMsg] };
    setActiveId(working.id);
    setInput("");
    setLoading(true);
    setError(null);
    await saveThread(working);

    try {
      let res;
      const apiMessages = working.messages;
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
            messages: apiMessages.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.text })),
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
            messages: [{ role: "system", content: systemPrompt }, ...apiMessages.map((m) => ({ role: m.role, content: m.text }))],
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
      await saveThread({ ...working, messages: [...working.messages, { role: "assistant", text: sanitizeText(reply, 8000), at: Date.now() }] });
    } catch (e) {
      setError(e.message || "The coach request failed.");
      await saveThread({ ...working, messages: [...working.messages, { role: "assistant", text: `Request failed: ${e.message || "unknown error"}`, at: Date.now(), error: true }] });
    } finally {
      setLoading(false);
    }
  };

  const applyRoutine = async (routine, index) => {
    const base = {
      habitName: sanitizeText(routine.name, 80),
      focus: sanitizeText(routine.focus || "Structure", 40),
      duration: Number(routine.duration) || 7,
      tasks: sanitizeList(routine.tasks, 10, 120),
      relapseLog: [],
      completedDates: [],
      status: "Active",
    };

    const localEntry = { ...base, id: `local-${Date.now()}`, startDate: Date.now() };
    writeLocal("habits", [localEntry, ...readLocal("habits", [])]);

    if (user) {
      try {
        await saveCloudRoutine(user.uid, { ...base, startDate: Date.now(), createdAt: Date.now(), bestStreak: 0 });
      } catch (fbErr) {
        console.warn("Firestore routine save skipped:", fbErr?.code || fbErr?.message);
      }
    }

    const token = readToken();
    if (token) {
      const ctx = buildUserContext(idbScans, readLocal("habits", []));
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
        <header className="px-5 md:px-6 py-4 border-b border-line">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-1">In-app coach</p>
              <h2 className="font-display text-2xl text-ink tracking-[-0.01em] truncate">Elite coach</h2>
              <p className="font-mono text-sm text-ink-soft mt-1 truncate">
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

          <div className="flex flex-wrap items-center gap-2 mt-3">
            <button
              onClick={startNewChat}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> New Chat
            </button>
            <button
              onClick={() => setShowChats((v) => !v)}
              aria-expanded={showChats}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" /> Saved Chats
              <span className="text-bronze tabular">{allThreads.length}</span>
            </button>
            <button
              onClick={() => setShowModel((v) => !v)}
              aria-expanded={showModel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
            >
              Model <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showModel ? "rotate-180" : ""}`} />
            </button>
          </div>

          {showModel && byok?.key && (
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Model id"
              aria-label="Model id"
              className="mt-3 w-full bg-canvas border border-line rounded-lg px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-soft/60 focus:outline-none focus:border-line-strong"
            />
          )}
        </header>

        {showChats && (
          <div className="border-b border-line max-h-[230px] overflow-y-auto bg-canvas/60">
            {allThreads.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-soft">No saved chats yet.</p>
            ) : (
              allThreads.map((t) => (
                <div key={t.id} className={`flex items-center gap-2 px-5 py-3 border-b border-line last:border-0 ${activeId === t.id ? "bg-card" : ""}`}>
                  <button onClick={() => selectThread(t.id)} className="flex-1 text-left min-w-0">
                    <span className="block text-sm text-ink truncate">{t.title || "Untitled chat"}</span>
                    <span className="block font-mono text-sm text-ink-soft truncate">
                      {new Date(t.updatedAt || Date.now()).toLocaleDateString()} · {t.messages?.length || 0} msgs
                    </span>
                  </button>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setPendingDelete(t);
                    }}
                    aria-label={`Delete chat ${t.title || "Untitled"}`}
                    className="w-8 h-8 rounded-full border border-line flex items-center justify-center text-ink-soft hover:text-crimson hover:border-crimson/30 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 md:px-6 py-5 space-y-4">
          {messages.length === 0 && !loading && (
            <div className="text-center py-10">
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
            const routine = m.role === "assistant" && coachPerms.recommendations ? parseRoutine(m.text) : null;
            return (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === "user" ? "bg-forest text-white rounded-tr-sm whitespace-pre-wrap" : "bg-canvas border border-line text-ink rounded-tl-sm"
                } ${m.error ? "border-crimson/30" : ""}`}>
                  {m.role === "assistant" ? (
                    <Markdown>{String(m.text).replace(/```apply_routine[\s\S]*?```/g, "").trim()}</Markdown>
                  ) : (
                    String(m.text).replace(/```apply_routine[\s\S]*?```/g, "").trim()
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

          {allPermissionsOff && (
            <div className="mb-3 flex items-start gap-2 text-sm text-bronze bg-bronze/5 border border-bronze/25 rounded-xl px-3 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              Coach data access is off in Settings - responses won&apos;t use your scans or activity until enabled.
            </div>
          )}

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

      <ConfirmModal
        open={!!pendingDelete}
        title={pendingDelete ? `Delete "${pendingDelete.title || "chat"}"?` : "Delete chat?"}
        message="It moves to Recently Deleted for 24 hours, so you can undo or restore it."
        confirmLabel="Delete chat"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => deleteThread(pendingDelete.id)}
      />
    </div>,
    document.body
  );
}
