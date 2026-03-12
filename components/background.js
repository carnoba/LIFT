"use client";

export default function Background() {
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      {/* Base gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-50 via-indigo-50/30 to-violet-50/20" />

      {/* Subtle dot grid */}
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: `radial-gradient(circle, #6366f1 0.5px, transparent 0.5px)`,
          backgroundSize: "24px 24px",
        }}
      />

      {/* Floating blobs */}
      <div className="blob absolute top-[-15%] right-[-10%] w-[500px] h-[500px] bg-indigo-100/40 rounded-full blur-[100px]" />
      <div className="blob-delay absolute bottom-[-15%] left-[-10%] w-[400px] h-[400px] bg-violet-100/30 rounded-full blur-[100px]" />
      <div className="blob absolute top-[40%] left-[50%] w-[300px] h-[300px] bg-sky-100/20 rounded-full blur-[80px]" />
    </div>
  );
}
