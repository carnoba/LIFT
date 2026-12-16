import { createRequire } from "module";

const require = createRequire(import.meta.url);
const mediapipeVersion = require("./node_modules/@mediapipe/tasks-vision/package.json").version;
const isDev = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://*.googleusercontent.com https://*.gstatic.com https://*.googleapis.com https://firebasestorage.googleapis.com",
  "media-src 'self' blob:",
  `connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://firebasestorage.googleapis.com https://cdn.jsdelivr.net https://storage.googleapis.com https://openrouter.ai https://api.openai.com https://api.anthropic.com https://api.deepseek.com https://fonts.googleapis.com https://fonts.gstatic.com${isDev ? " ws://localhost:3000 http://localhost:3000" : ""}`,
  "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
  // Required for Firebase Google popups; never plain same-origin.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];
if (!isDev) {
  securityHeaders.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    // Exact installed version, used for the CDN fallback in lib/vision.js.
    NEXT_PUBLIC_MEDIAPIPE_VERSION: mediapipeVersion,
  },
  eslint: {
    // Lint is run separately via `npm run lint` (0 errors). Skipping here avoids a
    // Next 15 FlatCompat serialization issue during build.
    ignoreDuringBuilds: true,
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
