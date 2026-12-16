"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useUIStore } from "@/lib/store";
import { auth, googleProvider } from "@/lib/firebase";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  setPersistence,
  browserLocalPersistence,
} from "firebase/auth";
import { X, Mail, Lock, Loader2, AlertCircle, ArrowRight } from "lucide-react";

const friendlyAuthError = (err) => {
  switch (err?.code) {
    case "auth/unauthorized-domain":
      return "This domain is not authorized for Google sign-in. Add it in Firebase Authentication > Settings > Authorized domains.";
    case "auth/operation-not-allowed":
      return "Google sign-in is not enabled for this project. Enable it in Firebase Authentication > Sign-in method.";
    case "auth/popup-blocked":
      return "Your browser blocked the sign-in popup. Allow popups and try again.";
    case "auth/cancelled-popup-request":
    case "auth/popup-closed-by-user":
      return "Sign-in was cancelled. Try again.";
    case "auth/account-exists-with-different-credential":
      return "This email already uses another sign-in method.";
    default:
      return err?.message || "Google sign-in failed.";
  }
};

export default function AuthModal() {
  const { authModalOpen, setAuthModalOpen } = useUIStore();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Complete a redirect-based Google sign-in when returning from OAuth.
  useEffect(() => {
    getRedirectResult(auth)
      .then((res) => {
        if (res?.user) setAuthModalOpen(false);
      })
      .catch((err) => {
        console.error("Redirect sign-in error:", err);
        setError(friendlyAuthError(err));
      });
  }, [setAuthModalOpen]);

  if (!authModalOpen) return null;

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await setPersistence(auth, browserLocalPersistence);
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
      setAuthModalOpen(false);
    } catch (err) {
      console.error(err);
      if (err.code === "auth/user-not-found" || err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") {
        setError("Invalid email or password.");
      } else if (err.code === "auth/email-already-in-use") {
        setError("Email already in use.");
      } else if (err.code === "auth/weak-password") {
        setError("Password should be at least 6 characters.");
      } else if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else {
        setError("Authentication failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      await setPersistence(auth, browserLocalPersistence);
      await signInWithPopup(auth, googleProvider);
      setAuthModalOpen(false);
    } catch (err) {
      console.error("Google popup sign-in failed:", err?.code, err?.message);
      const popupFallback = [
        "auth/popup-blocked",
        "auth/popup-closed-by-user",
        "auth/cancelled-popup-request",
        "auth/operation-not-supported-in-this-environment",
        "auth/web-storage-unsupported",
      ].includes(err?.code) || /popup|window\.closed/i.test(err?.message || "");

      if (popupFallback) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          console.error("Google redirect sign-in failed:", redirectErr?.code, redirectErr?.message);
          setError(friendlyAuthError(redirectErr));
        }
      } else {
        setError(friendlyAuthError(err));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence mode="wait">
      {authModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setAuthModalOpen(false)}
          />

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-md bg-card rounded-2xl border border-line shadow-panel overflow-hidden"
          >
            <button
              onClick={() => setAuthModalOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-full border border-line text-ink-soft hover:text-ink hover:border-line-strong transition-colors z-20"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="p-8 md:p-10">
              <p className="font-mono text-sm uppercase tracking-[0.1em] text-bronze mb-4">Account</p>
              <h2 className="text-3xl font-display text-ink tracking-[-0.01em]">
                {isLogin ? "Welcome back" : "Create your account"}
              </h2>
              <p className="text-ink-soft text-sm mt-3 leading-relaxed">
                {isLogin
                  ? "Sign in to access your scans and routines."
                  : "Save scans, track progress, and keep your routines in one place."}
              </p>

              <form onSubmit={handleAuth} className="space-y-5 mt-8">
                <div className="space-y-2">
                  <label className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-soft" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full bg-canvas border border-line rounded-xl py-3.5 pl-11 pr-4 text-sm text-ink placeholder:text-[#6F6B62] focus:outline-none focus:border-bronze/50 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="font-mono text-sm uppercase tracking-[0.06em] text-ink-soft">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-soft" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full bg-canvas border border-line rounded-xl py-3.5 pl-11 pr-4 text-sm text-ink placeholder:text-[#6F6B62] focus:outline-none focus:border-bronze/50 transition-colors"
                    />
                  </div>
                </div>

                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-3 text-[#D48A8A] text-sm bg-[#D48A8A]/10 p-3.5 rounded-xl border border-[#D48A8A]/20"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {error}
                  </motion.div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-forest text-white py-3.5 rounded-full font-mono text-sm uppercase tracking-[0.06em] flex items-center justify-center gap-3 hover:bg-bronze transition-colors disabled:opacity-60"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                    <>
                      <span>{isLogin ? "Sign in" : "Create account"}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-7 flex items-center gap-4">
                <div className="h-px flex-1 bg-line" />
                <span className="font-mono text-sm uppercase tracking-[0.1em] text-ink-soft">or</span>
                <div className="h-px flex-1 bg-line" />
              </div>

              <button
                onClick={handleGoogle}
                disabled={loading}
                className="mt-6 w-full flex items-center justify-center gap-3 py-3.5 rounded-full border border-line text-sm text-ink/90 hover:border-line-strong hover:bg-black/[0.02] transition-all disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                Continue with Google
              </button>

              <p className="text-center mt-8 text-sm text-ink-soft">
                {isLogin ? "No account?" : "Already have an account?"}{" "}
                <button onClick={() => setIsLogin(!isLogin)} className="text-ink underline underline-offset-4 decoration-line hover:decoration-bronze transition-colors">
                  {isLogin ? "Create one" : "Sign in"}
                </button>
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
