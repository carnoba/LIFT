"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus } from "lucide-react";

const faqs = [
  {
    q: "How does the AI analyze my photo?",
    a: "We use Google's Gemini AI to analyze your facial structure, including jawline definition, skin quality, eye area symmetry, and overall facial proportions. The analysis provides detailed scoring and personalized improvement recommendations.",
  },
  {
    q: "Is my data safe and private?",
    a: "Absolutely. Your photos are processed securely and are only stored if you're signed in (for your personal history). You can delete your account and all associated data at any time.",
  },
  {
    q: "What is the 30-Day Evolution Plan?",
    a: "Based on your facial analysis results, our AI generates a personalized 4-week plan with specific habits, exercises, and focus areas tailored to help you reach your peak aesthetic potential.",
  },
  {
    q: "Do I need to create an account?",
    a: "You need to sign in with Google to use the analysis feature. This helps us save your scan history and provide a personalized experience. Signing up is free and takes just one click.",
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
