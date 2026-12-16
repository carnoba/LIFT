"use client";

import { Download, Activity, ShieldCheck } from "lucide-react";
import { useRef, useState } from "react";
import { toJpeg } from "html-to-image";
import download from "downloadjs";

export default function ShareCard({ result, image }) {
  const cardRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const profile = result.aesthetic_profile || { archetype: "High Potential", strengths: [] };
  const metrics = result.metrics || {
    symmetry_balance: "Balanced",
    feature_definition: "Defined",
  };

  const handleDownload = async () => {
    if (!cardRef.current) return;
    setLoading(true);
    try {
      const dataUrl = await toJpeg(cardRef.current, {
        quality: 0.95,
        pixelRatio: 2,
        backgroundColor: "#F6F4EF",
      });
      download(dataUrl, `l1ft-scan-${Date.now()}.jpg`);
    } catch (err) {
      console.error("Share card export failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const rows = [
    { label: "Symmetry", status: metrics.symmetry_balance },
    { label: "Definition", status: metrics.feature_definition },
    { label: "Harmony", status: metrics.overall_harmony || "Balanced" },
  ];

  return (
    <div className="flex flex-col items-center gap-6">
      <div
        ref={cardRef}
        className="w-[320px] bg-canvas rounded-xl p-6 relative overflow-hidden text-ink border border-line"
      >
        <div className="flex items-center justify-between mb-6 relative z-10">
          <span className="font-display text-2xl tracking-[-0.02em]">L1FT</span>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-line text-sm font-mono uppercase tracking-[0.06em] text-bronze">
            <Activity className="w-3 h-3" /> Scan
          </div>
        </div>

        <div className="relative mb-6 z-10">
          <div className="w-full aspect-[4/5] rounded-lg overflow-hidden border border-line relative bg-[#EDEAE3]">
            <img src={image} className="w-full h-full object-cover" alt="Scan subject" />
          </div>
          <div className="absolute -bottom-3 left-3 right-3 bg-card border border-line px-3 py-2 rounded-lg shadow-card">
            <span className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft block">Profile</span>
            <p className="text-sm font-medium text-ink truncate">{profile.archetype}</p>
          </div>
        </div>

        <div className="space-y-2 mb-6 mt-8 relative z-10">
          {rows.map((m) => (
            <div key={m.label} className="bg-card border border-line rounded-lg px-3 py-2.5 flex items-center justify-between">
              <span className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">{m.label}</span>
              <span className="text-sm font-medium text-ink">{m.status}</span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-line relative z-10">
          <div className="flex items-center gap-1.5 text-ink-soft">
            <ShieldCheck className="w-3.5 h-3.5 text-bronze" />
            <span className="font-mono text-sm uppercase tracking-[0.06em]">Private record</span>
          </div>
          <span className="font-mono text-sm uppercase text-ink-soft tracking-[0.06em] tabular">2026</span>
        </div>
      </div>

      <button
        onClick={handleDownload}
        disabled={loading}
        className="inline-flex items-center gap-3 bg-forest text-white px-8 py-3.5 rounded-full font-mono text-sm uppercase tracking-[0.08em] transition-colors hover:bg-[#254D38] disabled:opacity-50"
      >
        {loading ? (
          <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
        ) : (
          <Download className="w-4 h-4" />
        )}
        Download card
      </button>
    </div>
  );
}
