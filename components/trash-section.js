"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Clock } from "lucide-react";
import { hoursLeft, listTrash, purgeExpiredTrash, removeTrash } from "@/lib/trash-store";
import { restoreTrashItem } from "@/lib/trash-restore";

const KIND_LABEL = { routine: "Routine", scan: "Gallery photo", chat: "Coach chat" };

export default function TrashSection() {
  const [items, setItems] = useState([]);

  const load = async () => setItems(await purgeExpiredTrash());

  useEffect(() => {
    load();
    window.addEventListener("l1ft:trash", load);
    window.addEventListener("l1ft:restored", load);
    return () => {
      window.removeEventListener("l1ft:trash", load);
      window.removeEventListener("l1ft:restored", load);
    };
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft">Recently deleted (24h)</p>
        <span className="font-mono text-sm text-ink-soft tabular">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-ink-soft leading-relaxed">Nothing deleted in the last 24 hours.</p>
      ) : (
        <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-3 p-3 bg-card">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink truncate">{item.label || KIND_LABEL[item.kind] || "Item"}</p>
                <p className="font-mono text-sm text-ink-soft inline-flex items-center gap-1.5">
                  <Clock className="w-3 h-3" /> {hoursLeft(item)}h left · {KIND_LABEL[item.kind] || item.kind}
                </p>
              </div>
              <button
                onClick={async () => {
                  await restoreTrashItem(item);
                  await removeTrash(item.id);
                  await load();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-forest hover:border-forest/30 transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Restore
              </button>
            </div>
          ))}
        </div>
      )}
      <p className="text-sm text-ink-soft mt-2">Items are removed permanently after 24 hours.</p>
    </div>
  );
}
