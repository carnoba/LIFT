"use client";

import { useSyncStore } from "@/lib/store";

export default function SyncStatus() {
  const { status, error } = useSyncStore();
  const synced = status === "synced";
  const connecting = status === "connecting";
  return (
    <span
      title={error || undefined}
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border font-mono text-sm uppercase tracking-[0.06em] ${
        synced
          ? "border-emerald/25 text-emerald bg-emerald/5"
          : "border-line text-ink-soft bg-canvas"
      }`}
    >
      <span className={`w-2 h-2 rounded-full ${synced ? "bg-emerald" : connecting ? "bg-bronze" : "bg-ink-soft/50"}`} />
      {synced ? "Cloud Synced" : connecting ? "Connecting" : "Local Only"}
      {!synced && error && <span className="normal-case tracking-normal text-crimson max-w-[220px] truncate">{error}</span>}
    </span>
  );
}
