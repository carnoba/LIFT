"use client";

import { motion } from "framer-motion";
import { STAGGER_CHILDREN_VARIANTS, FADE_UP_ANIMATION_VARIANTS } from "@/lib/constants";
import { ChevronLeft, Calendar, Trash2, ArrowUpRight, Image as ImageIcon, Activity, MessageSquare, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import SyncStatus from "@/components/sync-status";
import ConfirmModal from "@/components/confirm-modal";
import { hoursLeft, listTrash, purgeExpiredTrash, removeTrash } from "@/lib/trash-store";
import { restoreTrashItem } from "@/lib/trash-restore";
import { addTombstone, TOMBSTONES } from "@/lib/tombstones";
import { useUIStore } from "@/lib/store";

const archetypeOf = (scan) => scan.analysis?.aesthetic_profile?.archetype || scan.analysis?.aesthetic_match || "Scan";

const KIND = {
  routine: { label: "Routine", icon: Activity, tombstone: TOMBSTONES.routines },
  scan: { label: "Gallery photo", icon: ImageIcon, tombstone: TOMBSTONES.scans },
  chat: { label: "Coach chat", icon: MessageSquare, tombstone: TOMBSTONES.chats },
};

export default function GalleryView({ scans, onBack, onSelectScan, onDeleteScan }) {
  const [filter, setFilter] = useState("All");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [trash, setTrash] = useState([]);
  const [pendingPurge, setPendingPurge] = useState(null);
  const tab = useUIStore((s) => s.galleryTab || "scans");
  const setGalleryTab = useUIStore((s) => s.setGalleryTab);

  const uniqueScans = [...new Map((scans || []).map((s) => [s.id || `local-${s.timestamp}`, s])).values()];
  const archetypes = [...new Set(uniqueScans.map(archetypeOf))];
  const shown = filter === "All" ? uniqueScans : uniqueScans.filter((s) => archetypeOf(s) === filter);

  const fmtDate = (ts) => {
    const d = ts?.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };
  const scoreFor = (scan) => {
    const a = scan.analysis || {};
    if (typeof a.overall_score === "number") return a.overall_score.toFixed(1);
    const vals = [a.jawline?.score, a.symmetry?.score, a.eyes?.score, a.skin?.score].filter((v) => typeof v === "number");
    return vals.length ? (vals.reduce((x, y) => x + y, 0) / vals.length).toFixed(1) : "-";
  };

  const loadTrash = async () => setTrash(await purgeExpiredTrash());

  useEffect(() => {
    loadTrash();
    window.addEventListener("l1ft:trash", loadTrash);
    window.addEventListener("l1ft:restored", loadTrash);
    return () => {
      window.removeEventListener("l1ft:trash", loadTrash);
      window.removeEventListener("l1ft:restored", loadTrash);
    };
  }, []);

  useEffect(() => {
    if (tab === "trash") loadTrash();
  }, [tab]);

  const restore = async (item) => {
    await restoreTrashItem(item);
    await removeTrash(item.id);
    await loadTrash();
  };

  const purge = async () => {
    const item = pendingPurge;
    setPendingPurge(null);
    if (!item) return;
    const kind = KIND[item.kind];
    // A permanent delete must never be resurrected by a snapshot.
    if (kind?.tombstone && item.data?.id) addTombstone(kind.tombstone, item.data.id);
    await removeTrash(item.id);
    await loadTrash();
  };

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={STAGGER_CHILDREN_VARIANTS}
      className="w-full max-w-6xl mx-auto py-10 px-2 md:px-6"
    >
      <div className="flex items-end justify-between gap-6 border-b border-line pb-6 mb-6">
        <div>
          <p className="font-mono text-sm uppercase tracking-[0.08em] text-bronze mb-3">Record</p>
          <h1 className="text-4xl md:text-5xl font-display text-ink tracking-[-0.02em]">Gallery</h1>
          <p className="text-ink-soft mt-3 text-sm">Your scans, in order.</p>
          <div className="mt-3"><SyncStatus /></div>
        </div>
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-line text-ink-soft font-mono text-sm uppercase tracking-[0.06em] hover:text-ink hover:border-line-strong transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Back
        </button>
      </div>

      <div className="flex items-center gap-2 mb-8" role="tablist" aria-label="Gallery sections">
        <button
          role="tab"
          aria-selected={tab === "scans"}
          onClick={() => setGalleryTab("scans")}
          className={`px-4 py-2.5 rounded-full font-mono text-sm uppercase tracking-[0.06em] border transition-colors ${
            tab === "scans" ? "bg-forest text-white border-forest" : "bg-card text-ink-soft border-line hover:border-line-strong hover:text-ink"
          }`}
        >
          Scans ({uniqueScans.length})
        </button>
        <button
          role="tab"
          aria-selected={tab === "trash"}
          onClick={() => setGalleryTab("trash")}
          className={`px-4 py-2.5 rounded-full font-mono text-sm uppercase tracking-[0.06em] border transition-colors ${
            tab === "trash" ? "bg-forest text-white border-forest" : "bg-card text-ink-soft border-line hover:border-line-strong hover:text-ink"
          }`}
        >
          Trash ({trash.length})
        </button>
      </div>

      {tab === "scans" ? (
        uniqueScans.length === 0 ? (
          <motion.div variants={FADE_UP_ANIMATION_VARIANTS} className="flex flex-col items-start justify-center min-h-[35vh] border border-line rounded-2xl p-10 bg-canvas">
            <Calendar className="w-6 h-6 text-bronze/70 mb-6" />
            <h2 className="text-2xl font-display text-ink">No scans yet</h2>
            <p className="text-ink-soft mt-2 text-sm max-w-sm leading-relaxed">Your first analysis will appear here, with its score and date.</p>
          </motion.div>
        ) : (
          <>
            {archetypes.length > 1 && (
              <div className="flex flex-wrap gap-2 mb-6">
                {["All", ...archetypes].map((a) => (
                  <button
                    key={a}
                    onClick={() => setFilter(a)}
                    className={`px-4 py-2 rounded-full font-mono text-sm uppercase tracking-[0.06em] border transition-colors ${
                      filter === a ? "bg-forest text-white border-forest" : "bg-card text-ink-soft border-line hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {shown.map((scan, index) => (
                <motion.div
                  key={scan.id || index}
                  variants={FADE_UP_ANIMATION_VARIANTS}
                  className="group relative bg-card rounded-2xl overflow-hidden border border-line hover:border-line-strong transition-colors duration-300"
                >
                  <div className="aspect-[4/5] overflow-hidden relative bg-canvas">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={scan.image} alt="Scan" className="w-full h-full object-cover opacity-90 group-hover:opacity-100 group-hover:scale-[1.02] transition-all duration-700" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                    <div className="absolute top-4 left-4 font-mono text-sm uppercase tracking-[0.06em] text-white/85 tabular">
                      {fmtDate(scan.timestamp)}
                    </div>
                    <div className="absolute top-4 right-4 font-mono text-sm text-white/90 tabular">
                      {scoreFor(scan)}
                    </div>
                    <div className="absolute bottom-0 inset-x-0 p-5 flex items-end justify-between gap-4">
                      <div className="min-w-0">
                        <p className="font-display text-xl text-white tracking-[-0.01em] truncate">
                          {scan.analysis?.aesthetic_profile?.archetype || scan.analysis?.aesthetic_match || "Scan"}
                        </p>
                        <p className="font-mono text-sm uppercase tracking-[0.06em] text-white/70 mt-2">
                          {scan.analysis?.overall_aura || "Profile recorded"}
                        </p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          onClick={() => onSelectScan(scan)}
                          className="w-10 h-10 rounded-full border border-white/40 bg-black/40 flex items-center justify-center text-white hover:bg-forest hover:border-forest transition-colors"
                          aria-label="Open scan"
                        >
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setPendingDelete(scan); }}
                          className="w-10 h-10 rounded-full border border-white/30 bg-black/30 flex items-center justify-center text-white/85 hover:text-white hover:border-white/60 transition-colors"
                          aria-label="Delete scan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </>
        )
      ) : (
        <div className="space-y-3">
          {trash.length === 0 ? (
            <div className="border border-line rounded-2xl p-10 bg-canvas text-sm text-ink-soft">
              Nothing in Trash. Deleted scans, routines and chats stay here for 24 hours.
            </div>
          ) : (
            trash.map((item) => {
              const kind = KIND[item.kind] || KIND.scan;
              const Icon = kind.icon;
              return (
                <div key={item.id} className="flex flex-wrap items-center gap-4 p-4 bg-card border border-line rounded-xl">
                  {item.kind === "scan" && item.data?.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.data.image} alt="" className="w-14 h-14 rounded-lg object-cover border border-line shrink-0" />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-canvas border border-line flex items-center justify-center text-bronze shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full border border-line bg-canvas font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">
                        {kind.label}
                      </span>
                      <span className="font-mono text-sm text-ink-soft tabular">{hoursLeft(item)}h left</span>
                    </div>
                    <p className="text-sm text-ink mt-1 truncate">{item.label || kind.label}</p>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => restore(item)}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border border-line font-mono text-sm uppercase tracking-[0.06em] text-ink-soft hover:text-forest hover:border-forest/30 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Restore
                    </button>
                    <button
                      onClick={() => setPendingPurge(item)}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border border-crimson/30 font-mono text-sm uppercase tracking-[0.06em] text-crimson hover:bg-crimson/5 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete Permanently
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      <ConfirmModal
        open={!!pendingDelete}
        title="Delete this photo?"
        message="It moves to Trash for 24 hours, then it is removed permanently. You can undo right away."
        confirmLabel="Delete photo"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          const scan = pendingDelete;
          setPendingDelete(null);
          onDeleteScan(scan);
        }}
      />

      <ConfirmModal
        open={!!pendingPurge}
        title="Delete permanently?"
        message="This item cannot be recovered after this."
        confirmLabel="Delete permanently"
        onCancel={() => setPendingPurge(null)}
        onConfirm={purge}
      />
    </motion.div>
  );
}
