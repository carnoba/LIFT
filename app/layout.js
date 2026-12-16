import "./globals.css";
import Navbar from "@/components/navbar";
import AuthListener from "@/components/auth-listener";
import AuthModal from "@/components/auth-modal";
import SettingsModal from "@/components/settings-modal";
import UndoToast from "@/components/undo-toast";

export const metadata = {
  title: "L1FT — Open-source facial and posture analysis",
  description: "Private, on-device facial and posture geometry analysis with open JSON export to your own AI agent. Free and open source.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Serif+Display:ital@0;1&family=DM+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-canvas text-ink antialiased font-sans">
        <AuthListener />
        <Navbar />
        {children}
        <AuthModal />
        <SettingsModal />
        <UndoToast />
      </body>
    </html>
  );
}
