"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Check, Copy, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { readLocal, writeLocal } from "@/lib/local-store";
import { idbGetScans } from "@/lib/idb-cache";
import { PERMISSION_DEFS, readPermissions, writePermissions, generateToken, readToken, writeToken } from "@/lib/permissions";
import { buildMcpConfigs } from "@/lib/mcp-config";
import { buildUserContext } from "@/lib/user-context";

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

export default function QuickConnect({ open, onClose, result }) {
  const [permissions, setPermissions] = useState(readPermissions);
  const [token, setToken] = useState(null);
  const [copied, setCopied] = useState(false);
  const [localScans, setLocalScans] = useState([]);

  useEffect(() => {
    if (!open) return;
    idbGetScans(null).then(setLocalScans);
  }, [open]);

  const userContext = useMemo(() => {
    if (!open) return null;
    const merged = result ? [{ analysis: result, timestamp: Date.now() }, ...localScans] : localScans;
    return buildUserContext(merged, readLocal("habits", []));
  }, [open, result, localScans]);

  useEffect(() => {
    if (!open || !userContext) return;
    const next = generateToken(permissions, userContext);
    setToken(next);
    writeToken(next);
  }, [open, userContext, permissions]);

  if (!open) return null;

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const configs = buildMcpConfigs(origin, token || "GENERATE_A_SYNC_KEY_FIRST");
  const claudeCode = configs.find((c) => c.id === "claude-code")?.config || {};

  const toggle = (key) => {
    const def = PERMISSION_DEFS.find((p) => p.key === key);
    if (def?.required) return;
    const next = { ...permissions, [key]: !permissions[key] };
    setPermissions(next);
    writePermissions(next);
  };

  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-ink/45"
      />
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        role="dialog"
        aria-modal="true"
        aria-label="Quick connect"
        className="relative w-full max-w-lg bg-card border border-line rounded-2xl p-6 md:p-8 shadow-panel max-h-[90vh] overflow-y-auto"
      >
        <button
          onClick={onClose}
          aria-label="Close quick connect"
          className="absolute top-5 right-5 w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-2">Quick connect</p>
        <h3 className="font-display text-2xl text-ink tracking-[-0.01em] mb-1">Send this scan to your agent</h3>
        <p className="text-sm text-ink-soft mb-5 leading-relaxed">
          A sync key is generated with only the permissions you allow. Photos are never shared.
        </p>

        <div className="space-y-1 mb-5">
          {PERMISSION_DEFS.map((perm) => (
            <label key={perm.key} className="flex items-center gap-3 py-2 cursor-pointer border-b border-line last:border-0">
              <input
                type="checkbox"
                checked={!!permissions[perm.key]}
                disabled={perm.required}
                onChange={() => toggle(perm.key)}
                className="w-4 h-4 accent-[#1B3B2B]"
              />
              <span className="text-sm text-ink">{perm.label}</span>
            </label>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 mb-2">
          <p className="font-mono text-sm text-ink-soft">.mcp.json · Claude Code</p>
          <button
            onClick={async () => { if (await copyText(JSON.stringify(claudeCode, null, 2))) { setCopied(true); setTimeout(() => setCopied(false), 1600); } }}
            className="inline-flex items-center gap-2 font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-ink"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <pre className="bg-canvas border border-line rounded-xl p-4 font-mono text-sm leading-relaxed text-ink overflow-auto max-h-[180px]">
          {JSON.stringify(claudeCode, null, 2)}
        </pre>

        <div className="mt-5 flex items-center gap-2 text-sm text-ink-soft">
          <ShieldCheck className="w-4 h-4 text-bronze shrink-0" />
          Key stored in this browser only.
        </div>

        <Link
          href="/connect"
          className="mt-5 inline-flex items-center justify-center w-full py-3 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.06em] hover:bg-[#254D38] transition-colors"
        >
          Open full Connect hub
        </Link>
      </motion.div>
    </div>
  );
}
