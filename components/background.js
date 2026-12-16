"use client";

export default function Background() {
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-canvas">
      {/* Warm daylight wash */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_50%_at_50%_-10%,rgba(140,90,43,0.07),transparent_70%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_85%_100%,rgba(27,59,43,0.05),transparent_70%)]" />
      {/* Architectural hairline grid */}
      <div
        className="absolute inset-0 opacity-[0.5]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(20,20,19,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,20,19,0.05) 1px, transparent 1px)",
          backgroundSize: "160px 160px",
        }}
      />
    </div>
  );
}
