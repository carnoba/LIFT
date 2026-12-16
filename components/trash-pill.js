"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { purgeExpiredTrash } from "@/lib/trash-store";
import { useUIStore } from "@/lib/store";

export default function TrashPill() {
  const [count, setCount] = useState(0);
  const setSettingsModalOpen = useUIStore((s) => s.setSettingsModalOpen);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const items = await purgeExpiredTrash();
      if (!cancelled) setCount(items.length);
    };
    load();
    window.addEventListener("l1ft:trash", load);
    return () => {
      cancelled = true;
      window.removeEventListener("l1ft:trash", load);
    };
  }, []);

  if (!count) return null;
  return (
    <button
      onClick={() => setSettingsModalOpen(true)}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line bg-canvas font-mono text-sm text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
    >
      <Trash2 className="w-3.5 h-3.5" /> Recently deleted · {count}
    </button>
  );
}
