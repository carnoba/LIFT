"use client";

import Navbar from "@/components/navbar";
import Background from "@/components/background";
import ParticleCanvas from "@/components/particle-canvas";
import AgentConnect from "@/components/connect/agent-connect";
import AuthModal from "@/components/auth-modal";
import SettingsModal from "@/components/settings-modal";

export default function ConnectPage() {
  return (
    <main className="relative min-h-screen bg-canvas text-ink selection:bg-bronze/30 selection:text-ink">
      <Background />
      <ParticleCanvas />
      <Navbar />
      <div className="pt-8 md:pt-10 pb-20 relative z-10 w-full flex flex-col items-center px-4 md:px-6 overflow-x-hidden">
        <AgentConnect />
      </div>
      <AuthModal />
      <SettingsModal />
      <footer className="relative z-10 py-10 border-t border-line mt-auto">
        <p className="text-center font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">
          L1FT <span className="text-ink-soft/50 mx-2">/</span> Open source, privacy first
        </p>
      </footer>
    </main>
  );
}
