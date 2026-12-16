/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F6F4EF",
        card: "#FFFFFF",
        ink: "#141413",
        "ink-soft": "#47443E",
        line: "#D8D2C7",
        "line-strong": "#C0B8A9",
        forest: "#1B3B2B",
        bronze: "#8C5A2B",
        "bronze-soft": "#A97B45",
        emerald: "#1F7A4D",
        amber: "#A6701F",
        crimson: "#A63D2F",
      },
      fontFamily: {
        display: ['"DM Serif Display"', "Georgia", "serif"],
        sans: ['"DM Sans"', "system-ui", "sans-serif"],
        mono: ['"DM Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      keyframes: {
        fadeRise: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        revealLine: {
          "0%": { transform: "scaleX(0)" },
          "100%": { transform: "scaleX(1)" },
        },
      },
      animation: {
        "fade-rise": "fadeRise 0.8s cubic-bezier(0.22, 1, 0.36, 1) both",
        "reveal-line": "revealLine 1.2s cubic-bezier(0.22, 1, 0.36, 1) both",
      },
      boxShadow: {
        panel: "0 24px 80px rgba(20,20,19,0.10)",
        card: "0 1px 2px rgba(20,20,19,0.04), 0 8px 24px rgba(20,20,19,0.05)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
