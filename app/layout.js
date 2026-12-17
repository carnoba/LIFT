import "./globals.css";
import Navbar from "@/components/navbar";
import AuthListener from "@/components/auth-listener";
import AuthModal from "@/components/auth-modal";
import SettingsModal from "@/components/settings-modal";
import UndoToast from "@/components/undo-toast";

const SITE_URL = "https://l1ft-remastered.vercel.app";
const TITLE = "L1FT - On-device facial & posture analysis with your AI coach";
const DESCRIPTION =
  "Private facial and posture geometry analysis in your browser: MediaPipe landmarks, hairline and pixel skin audit, calibrated biometric index, date-locked routines, community challenges, and an MCP/BYOK bridge to ChatGPT, Claude, DeepSeek or OpenCode.";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: "%s | L1FT",
  },
  description: DESCRIPTION,
  keywords: [
    "facial analysis",
    "posture analysis",
    "MediaPipe",
    "computer vision",
    "on-device AI",
    "privacy-first",
    "biometric report",
    "AI coach",
    "BYOK",
    "MCP",
    "Model Context Protocol",
    "habit tracker",
    "Next.js",
    "open source",
  ],
  authors: [{ name: "Syed Muhammad Haris", url: "https://github.com/carnoba" }],
  creator: "Syed Muhammad Haris / carnoba",
  alternates: { canonical: "/" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: "L1FT",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "L1FT - on-device facial and posture analysis" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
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
