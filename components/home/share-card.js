"use client";

import { Download, ShieldCheck } from "lucide-react";
import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import download from "downloadjs";

const fmtDate = (date) =>
  new Date(date || Date.now()).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export default function ShareCard({ result, image, date }) {
  const cardRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const profile = result.aesthetic_profile || { archetype: "Unclassified", strengths: [] };
  const measurements = result.measurements || {};
  const byKey = Object.fromEntries((result.report || []).map((m) => [m.key, m]));

  const overall =
    result.overall_score != null
      ? Number(result.overall_score).toFixed(1)
      : (() => {
          const scores = (result.report || []).map((m) => m.score).filter((v) => typeof v === "number");
          return scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : "–";
        })();

  const metrics = [
    { label: "Bilateral symmetry", value: byKey.symmetry?.display || (measurements.symmetry_pct != null ? `${measurements.symmetry_pct}%` : "n/a") },
    { label: "Jaw / cheekbone", value: byKey.jaw?.display || (measurements.jaw_cheek_ratio != null ? measurements.jaw_cheek_ratio.toFixed(2) : "n/a") },
    { label: "Gonial angle", value: byKey.gonial?.display || (measurements.gonial_angle_deg != null ? `${measurements.gonial_angle_deg}°` : "n/a") },
    { label: "Canthal tilt", value: byKey.canthal?.display || (measurements.canthal_tilt_deg != null ? `${measurements.canthal_tilt_deg > 0 ? "+" : ""}${measurements.canthal_tilt_deg}°` : "n/a") },
  ];

  const strengths = (profile.strengths || []).slice(0, 3);

  const handleDownload = async () => {
    if (!cardRef.current) return;
    setLoading(true);
    try {
      // skipFonts avoids cross-origin CSS inlining errors; the card uses system fallbacks.
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 3,
        cacheBust: true,
        backgroundColor: "#F6F4EF",
        skipFonts: true,
      });
      download(dataUrl, `l1ft-report-${Date.now()}.png`);
    } catch (err) {
      console.error("Share card export failed:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-6 w-full">
      <div ref={cardRef} className="w-[360px] max-w-full bg-canvas rounded-2xl border border-line p-6 text-ink">
        <div className="flex items-center justify-between border-b border-line pb-4 mb-5">
          <span className="font-display text-2xl tracking-[-0.02em] leading-none">L1FT</span>
          <span className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">{fmtDate(date)}</span>
        </div>

        <div className="flex items-end justify-between gap-4 mb-5">
          <div className="min-w-0">
            <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft mb-1">Overall geometry index</p>
            <p className="font-display text-6xl leading-none text-ink tabular">{overall}</p>
            <p className="text-base text-ink mt-3 truncate">{profile.archetype}</p>
          </div>
          {image && (
            <div className="w-16 h-20 rounded-lg overflow-hidden border border-line bg-[#EDEAE3] shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt="" className="w-full h-full object-cover" />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-px bg-line border border-line rounded-xl overflow-hidden mb-5">
          {metrics.map((m) => (
            <div key={m.label} className="bg-card p-3.5">
              <p className="font-mono text-sm uppercase tracking-[0.04em] text-ink-soft leading-tight">{m.label}</p>
              <p className="font-mono text-lg text-ink mt-1.5 tabular leading-none">{m.value}</p>
            </div>
          ))}
        </div>

        {strengths.length > 0 && (
          <div className="mb-5">
            <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft mb-2">Strengths</p>
            <div className="flex flex-wrap gap-2">
              {strengths.map((s, i) => (
                <span key={i} className="px-3 py-1.5 rounded-full border border-line bg-card text-sm text-ink max-w-full break-words">
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-line pt-4">
          <div className="flex items-center gap-1.5 text-ink-soft">
            <ShieldCheck className="w-3.5 h-3.5 text-bronze" />
            <span className="font-mono text-sm uppercase tracking-[0.06em]">On-device analysis</span>
          </div>
          <span className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">Open source</span>
        </div>
      </div>

      <button
        onClick={handleDownload}
        disabled={loading}
        className="inline-flex items-center gap-3 bg-forest text-white px-8 py-3.5 rounded-full font-mono text-sm uppercase tracking-[0.06em] transition-colors hover:bg-[#254D38] disabled:opacity-50"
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
