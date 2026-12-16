"use client";

import { useToastStore } from "@/lib/store";
import { Undo2, X } from "lucide-react";

export default function UndoToast() {
  const toast = useToastStore((s) => s.toast);
  const dismiss = useToastStore((s) => s.dismissToast);
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-2rem)] max-w-md"
    >
      <div className="flex items-center gap-3 bg-ink text-white rounded-full pl-5 pr-2 py-2 shadow-[0_18px_40px_-16px_rgba(20,20,19,0.6)]">
        <span className="text-sm flex-1 truncate">{toast.message}</span>
        {toast.onUndo && (
          <button
            onClick={async () => {
              try {
                await toast.onUndo();
              } finally {
                dismiss();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 font-mono text-sm uppercase tracking-[0.06em] hover:bg-white/20 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
        )}
        <button
          onClick={dismiss}
          aria-label="Dismiss notification"
          className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
