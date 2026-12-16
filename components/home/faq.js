"use client";

import { memo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus } from "lucide-react";

const faqs = [
  {
    q: "What runs on my device?",
    a: "Facial landmark detection and all geometry - symmetry, facial thirds, posture angles - run in your browser with MediaPipe. The image is never sent to L1FT for analysis.",
  },
  {
    q: "Are my photos uploaded?",
    a: "Not for analysis. If you choose to save a scan, it is stored in your own account (Firebase) or in this browser. You can delete any saved scan from the Gallery at any time.",
  },
  {
    q: "Do I need an account?",
    a: "No. Guests can scan, save locally, and use routines and challenges immediately. Signing in only adds sync across devices and an account-backed Gallery.",
  },
  {
    q: "Is L1FT free?",
    a: "Yes. L1FT is open source and free to use - no tiers, no Pro badges, no checkout. You can read and extend the code on GitHub.",
  },
  {
    q: "Which AI agents can I connect?",
    a: "Any agent that accepts text or JSON: ChatGPT, Claude, DeepSeek, OpenCode, Cursor, or your own tooling via the personal /api/context endpoint. Bring your own key if you want the agent to run inside L1FT.",
  },
  {
    q: "What happens to my API key?",
    a: "If you save a BYOK key, it stays in this browser's localStorage and is never sent to L1FT. Remove it any time from the Connect page.",
  },
  {
    q: "Can I share routines?",
    a: "Yes. Export a routine set as JSON or copy a share link, and import someone else's routine in one click from the Routines page.",
  },
];

function FAQItem({ q, a, index }) {
  const [open, setOpen] = useState(false);
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: index * 0.06 }}
      className="border-b border-line last:border-0"
    >
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full flex justify-between items-start text-left py-5 gap-6 group"
      >
        <span className="text-ink/90 text-base md:text-lg leading-snug group-hover:text-ink transition-colors">
          {q}
        </span>
        <span className="mt-0.5 w-7 h-7 rounded-full border border-line flex items-center justify-center shrink-0 text-ink-soft group-hover:border-line-strong group-hover:text-ink transition-colors">
          {open ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
        </span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <p className="pb-6 text-ink-soft text-base leading-relaxed pr-10 max-w-3xl">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function FAQ() {
  return (
    <div className="mt-28 md:mt-36 w-full max-w-3xl px-2 mx-auto">
      <div className="flex items-end justify-between gap-6 mb-10 border-b border-line pb-6">
        <div>
          <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-3">FAQ</p>
          <h2 className="font-display text-3xl md:text-4xl text-ink tracking-[-0.02em]">Common questions</h2>
        </div>
        <span className="hidden md:block font-mono text-sm uppercase tracking-[0.06em] text-ink-soft tabular">
          {String(faqs.length).padStart(2, "0")}
        </span>
      </div>
      <div>
        {faqs.map((f, i) => (
          <FAQItem key={f.q} index={i} {...f} />
        ))}
      </div>
    </div>
  );
}

export default memo(FAQ);
