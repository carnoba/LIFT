import "./globals.css";

export const metadata = {
  title: "L1FT – AI-Powered Personal Evolution",
  description: "Unlock your peak potential with AI-powered facial analysis. Personalized insights, evolution roadmaps, and actionable improvement plans.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Space+Grotesk:wght@500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#fafbfe] text-slate-800 antialiased font-default tracking-tight">
        {children}
      </body>
    </html>
  );
}
