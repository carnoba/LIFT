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
        primary: "#0a0a0a",
        accent: "#6366f1",
        "accent-light": "#818cf8",
        "accent-glow": "#a5b4fc",
        surface: "#f8fafc",
        "surface-alt": "#f1f5f9",
        border: "#e2e8f0",
      },
      fontFamily: {
        display: ["Space Grotesk", "sans-serif"],
        default: ["Inter", "sans-serif"],
      },
      keyframes: {
        blobFloat: {
          "0%, 100%": { transform: "translate(0, 0) scale(1)" },
          "33%": { transform: "translate(30px, -20px) scale(1.05)" },
          "66%": { transform: "translate(-20px, 20px) scale(0.95)" },
        },
        scanDown: {
          "0%": { transform: "translateY(-300px)", opacity: "0" },
          "20%": { opacity: "1" },
          "80%": { opacity: "1" },
          "100%": { transform: "translateY(300px)", opacity: "0" },
        },
      },
      animation: {
        blob: "blobFloat 20s ease-in-out infinite",
        "blob-reverse": "blobFloat 25s ease-in-out infinite reverse",
        scan: "scanDown 3s cubic-bezier(0.4, 0, 0.2, 1) infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
