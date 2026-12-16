"use client";

import { motion } from "framer-motion";
import { useUIStore } from "@/lib/store";
import { UploadCloud, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export default function UploadModal({ onUpload }) {
  const { uploadModalOpen, setUploadModalOpen } = useUIStore();
  const [image, setImage] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const loadImageElement = (file) =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Image could not be decoded.")); };
      img.src = url;
    });

  const handleFile = async (f) => {
    if (!f || !f.type.startsWith("image/")) return;
    if (f.size / 1024 / 1024 > 10) {
      alert("File too large. Max 10MB.");
      return;
    }

    try {
      // createImageBitmap honours EXIF orientation and decodes PNG/JPEG/WEBP.
      let source;
      if ("createImageBitmap" in window) {
        try {
          source = await createImageBitmap(f, { imageOrientation: "from-image" });
        } catch {
          source = await createImageBitmap(f);
        }
      } else {
        source = await loadImageElement(f);
      }

      const MAX_DIM = 1280;
      const w = source.width;
      const h = source.height;
      const scale = Math.min(1, MAX_DIM / Math.max(w, h));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      source.close?.();

      setImage(canvas.toDataURL("image/jpeg", 0.85));
    } catch (e) {
      console.error("Image read error:", e);
      alert("That image could not be read. Try a JPEG, PNG or WEBP photo.");
    }
  };

  const onConfirm = () => {
    if (image) {
      onUpload(image);
      setUploadModalOpen(false);
      setImage(null);
    }
  };

  if (!uploadModalOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => { setUploadModalOpen(false); setImage(null); }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-lg bg-card rounded-2xl border border-line shadow-panel overflow-hidden"
      >
        <div className="p-6 md:p-7 flex justify-between items-start border-b border-line">
          <div>
            <p className="font-mono text-sm uppercase tracking-[0.1em] text-bronze mb-3">New scan</p>
            <h3 className="text-2xl font-display text-ink tracking-[-0.01em]">Upload a portrait</h3>
            <p className="text-sm text-ink-soft mt-2 leading-relaxed">
              Front-facing, even light. Your image is processed for analysis.
            </p>
          </div>
          <button
            onClick={() => { setUploadModalOpen(false); setImage(null); }}
            className="w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 md:p-7">
          <label
            className={cn(
              "relative group flex flex-col items-center justify-center w-full aspect-[4/3] rounded-xl border transition-all cursor-pointer overflow-hidden",
              dragActive ? "border-bronze/60 bg-bronze/[0.04]" : "border-line bg-canvas/40 hover:border-line-strong"
            )}
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => { e.preventDefault(); setDragActive(false); handleFile(e.dataTransfer.files[0]); }}
          >
            {image ? (
              <img src={image} className="w-full h-full object-cover" alt="Selected portrait preview" />
            ) : (
              <div className="flex flex-col items-center gap-4 text-center px-8">
                <div className="w-12 h-12 rounded-full border border-line flex items-center justify-center text-ink-soft group-hover:text-bronze group-hover:border-bronze/40 transition-colors">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-ink/90">Drop an image here, or click to browse</p>
                  <p className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft mt-2">JPEG / PNG / WEBP &middot; Max 10 MB</p>
                </div>
              </div>
            )}
            <input type="file" className="hidden" accept="image/jpeg,image/png,image/webp,image/*" onChange={(e) => handleFile(e.target.files[0])} />
          </label>

          <div className="flex gap-3 mt-6">
            {image && (
              <button
                onClick={() => setImage(null)}
                className="flex-1 py-3.5 rounded-full border border-line text-ink-soft font-mono text-sm uppercase tracking-[0.06em] hover:text-ink hover:border-line-strong transition-colors"
              >
                Clear
              </button>
            )}
            <button
              disabled={!image}
              onClick={onConfirm}
              className={cn(
                "flex-1 py-3.5 rounded-full font-mono text-sm uppercase tracking-[0.06em] transition-all",
                image
                  ? "bg-forest text-white hover:bg-bronze"
                  : "bg-black/[0.04] text-[#6F6B62] cursor-not-allowed border border-line"
              )}
            >
              Run analysis
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
