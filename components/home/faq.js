"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus } from "lucide-react";

const faqs = [
  {
    q: "How does the L1FT Aesthetic Coach analyze my photo?",
    a: "Our AI analyzes your unique bone structure and facial harmony using deep-vision landmarks. Instead of cold scores, it identifies your key strengths and growth areas to project your peak aesthetic potential.",
  },
  {
    q: "Is my biometric data safe?",
    a: "Absolutely. Your photos are processed securely for aesthetic analysis and are only stored if you're signed in to track your 28-day evolution. You have full control to delete all data at any time.",
  },
  {
    q: "What is the Daily Quest system?",
    a: "Based on your specific feature definition, we generate a 4-week evolution plan. Each day has a 'Quest' designed to sharpen your aesthetics through personalized habits, exercises, and skincare.",
  },
  {
    q: "Do I need to sign in to see my vision?",
    a: "Yes, signing in with Google allows the AI to track your progress over time in the Evolution Gallery and unlock the full 28-day Quest roadmap.",
  },
];

function FAQItem({ q, a, index }) {
  const [open, setOpen] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: index * 0.1 }}
      className="border-b border-slate-100 last:border-0"
    >
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex justify-between items-center text-left py-5 group"
      >
        <span className="font-semibold text-slate-700 text-sm pr-4 group-hover:text-indigo-600 transition-colors">
          {q}
        </span>
        <div
          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all ${
            open
              ? "bg-indigo-50 text-indigo-500 rotate-0"
              : "bg-slate-50 text-slate-400 rotate-0"
          }`}
        >
          {open ? (
            <Minus className="w-3.5 h-3.5" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
        </div>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <p className="pb-5 text-slate-500 text-sm leading-relaxed pr-12">
              {a}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function FAQ() {
  return (
    <div className="mt-24 w-full max-w-2xl px-6 mx-auto">
      <div className="text-center mb-10">
        <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">
          FAQ
        </span>
        <h2 className="font-display text-3xl md:text-4xl text-slate-900 mt-2">
          Common Questions
        </h2>
      </div>
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 md:p-8">
        {faqs.map((f, i) => (
          <FAQItem key={i} index={i} {...f} />
        ))}
      </div>
    </div>
  );
}
