"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { purgeExpiredTrash } from "@/lib/trash-store";
import { useUIStore } from "@/lib/store";
import { useRouter, usePathname } from "next/navigation";

export default function TrashPill() {
  const [count, setCount] = useState(0);
  const setGalleryOpen = useUIStore((s) => s.setGalleryOpen);
  const setGalleryTab = useUIStore((s) => s.setGalleryTab);
  const router = useRouter();
  const pathname = usePathname();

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
      onClick={() => {
        setGalleryTab("trash");
        setGalleryOpen(true);
        if (pathname !== "/") router.push("/");
      }}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-line bg-canvas font-mono text-sm text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
    >
      <Trash2 className="w-3.5 h-3.5" /> Recently deleted · {count}
    </button>
  );
}
