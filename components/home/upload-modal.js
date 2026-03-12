"use client";

import { motion } from "framer-motion";
import { useUIStore } from "@/lib/store";
import { UploadCloud, X, Image as ImageIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export default function UploadModal({ onUpload }) {
  const { uploadModalOpen, setUploadModalOpen } = useUIStore();
  const [image, setImage] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const handleFile = (f) => {
    if (f && f.type.startsWith("image/")) {
      if (f.size / 1024 / 1024 > 10) {
        alert("File too large. Max 10MB.");
        return;
      }
      
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new window.Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const MAX_SIZE = 800;
          let width = img.width;
          let height = img.height;

          if (width > height && width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          } else if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);

          // Compress to 80% quality JPEG
          const compressedBase64 = canvas.toDataURL("image/jpeg", 0.8);
          setImage(compressedBase64);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(f);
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
      {/* Overlay */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => { setUploadModalOpen(false); setImage(null); }}
        className="absolute inset-0 bg-slate-900/20 backdrop-blur-sm"
      />

      {/* Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ type: "spring", bounce: 0.25 }}
        className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl shadow-slate-200/50 border border-slate-100 overflow-hidden"
      >
        {/* Header */}
        <div className="p-6 flex justify-between items-center border-b border-slate-50">
          <div>
            <h3 className="text-lg font-display text-slate-900">Upload Photo</h3>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              Front-facing, good lighting recommended
            </p>
          </div>
          <button
            onClick={() => { setUploadModalOpen(false); setImage(null); }}
            className="w-8 h-8 rounded-full hover:bg-slate-50 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        {/* Upload Area */}
        <div className="p-6">
          <label
            className={cn(
              "relative group flex flex-col items-center justify-center w-full aspect-[4/3] rounded-2xl border-2 border-dashed transition-all cursor-pointer",
              dragActive
                ? "border-indigo-400 bg-indigo-50/50"
                : "border-slate-200 bg-slate-50/50 hover:border-indigo-300 hover:bg-indigo-50/30"
            )}
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFile(e.dataTransfer.files[0]);
            }}
          >
            {image ? (
              <img
                src={image}
                className="w-full h-full object-cover rounded-xl"
                alt="Preview"
              />
            ) : (
              <div className="flex flex-col items-center gap-3 text-center px-8">
                <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center transition-transform group-hover:scale-110">
                  <UploadCloud className="w-6 h-6 text-indigo-400" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-slate-700">
                    Drop your photo here or click to browse
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    JPEG, PNG · Max 10MB
                  </p>
                </div>
              </div>
            )}
            <input
              type="file"
              className="hidden"
              accept="image/*"
              onChange={(e) => handleFile(e.target.files[0])}
            />
          </label>

          {/* Action Buttons */}
          <div className="flex gap-3 mt-5">
            {image && (
              <button
                onClick={() => setImage(null)}
                className="flex-1 py-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-500 hover:bg-slate-50 transition-colors"
              >
                Clear
              </button>
            )}
            <button
              disabled={!image}
              onClick={onConfirm}
              className={cn(
                "flex-1 py-3 rounded-xl text-sm font-semibold transition-all",
                image
                  ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-200/50 hover:shadow-xl active:scale-[0.98]"
                  : "bg-slate-100 text-slate-300 cursor-not-allowed"
              )}
            >
              Analyze Photo
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
