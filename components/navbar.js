"use client";

import { useSessionStore, useUIStore } from "@/lib/store";
import { auth } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { useState, useEffect } from "react";
import { LogOut, User, Settings } from "lucide-react";
import { clearSensitiveSession } from "@/lib/session-cleanup";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";

const links = [
  { href: "/routines", label: "Routines" },
  { href: "/connect", label: "Connect" },
];

export default function Navbar() {
  const { user } = useSessionStore();
  const [scrolled, setScrolled] = useState(false);
  const setAuthModalOpen = useUIStore((s) => s.setAuthModalOpen);
  const setSettingsModalOpen = useUIStore((s) => s.setSettingsModalOpen);
  const router = useRouter();
  const pathname = usePathname();
  const resetHome = useUIStore((s) => s.resetHome);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      className={`sticky top-0 z-50 h-16 flex items-center justify-between px-5 md:px-10 border-b transition-shadow duration-300 ${
        scrolled
          ? "bg-canvas/98 border-line shadow-[0_1px_0_rgba(20,20,19,0.04)]"
          : "bg-canvas/98 border-line"
      }`}
    >
      <Link
        href="/"
        aria-label="L1FT home"
        onClick={() => {
          resetHome();
          if (pathname === "/") window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        className="flex items-baseline gap-2 group"
      >
        <span className="font-display text-2xl text-ink tracking-[-0.02em]">L1FT</span>
        <span className="hidden sm:inline font-mono text-sm uppercase tracking-[0.08em] text-ink-soft group-hover:text-bronze transition-colors">
          Studio
        </span>
      </Link>

      <div className="absolute left-1/2 -translate-x-1/2 hidden lg:flex items-center gap-8">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="font-mono text-sm uppercase tracking-[0.08em] text-ink-soft hover:text-ink transition-colors"
          >
            {l.label}
          </Link>
        ))}
      </div>

      <div className="flex items-center gap-2 md:gap-3">
        {user ? (
          <>
            <button
              onClick={() => {
                router.push("/");
                setTimeout(() => {
                  useUIStore.getState().setGalleryTab("scans");
                  useUIStore.getState().setGalleryOpen(true);
                }, 100);
              }}
              className="hidden sm:inline font-mono text-sm uppercase tracking-[0.08em] text-ink-soft hover:text-ink transition-colors"
            >
              Gallery
            </button>
            <div className="flex items-center gap-2 pl-3 border-l border-line">
              <div className="w-8 h-8 rounded-full overflow-hidden border border-line bg-canvas flex items-center justify-center">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-4 h-4 text-ink-soft" />
                )}
              </div>
              <button
                onClick={() => setSettingsModalOpen(true)}
                className="w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
                title="Account settings"
                aria-label="Account settings"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                onClick={async () => { await clearSensitiveSession(user?.uid); await signOut(auth); }}
                className="w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink-soft hover:text-crimson hover:border-crimson/30 transition-colors"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          <>
            <button
              onClick={() => {
                router.push("/");
                setTimeout(() => {
                  useUIStore.getState().setGalleryTab("scans");
                  useUIStore.getState().setGalleryOpen(true);
                }, 100);
              }}
              className="hidden sm:inline font-mono text-sm uppercase tracking-[0.08em] text-ink-soft hover:text-ink transition-colors"
            >
              Gallery
            </button>
            <button
              onClick={() => setSettingsModalOpen(true)}
              className="w-9 h-9 rounded-full border border-line flex items-center justify-center text-ink-soft hover:text-ink hover:border-line-strong transition-colors"
              aria-label="Settings"
              title="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={() => setAuthModalOpen(true)}
              className="px-5 py-2.5 rounded-full bg-forest text-white font-mono text-sm uppercase tracking-[0.08em] hover:bg-[#254D38] transition-colors"
            >
              Sign in
            </button>
          </>
        )}
      </div>
    </nav>
  );
}
