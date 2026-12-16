import { createRequire } from "module";

const require = createRequire(import.meta.url);
const mediapipeVersion = require("./node_modules/@mediapipe/tasks-vision/package.json").version;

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
    return [
      {
        source: "/(.*)",
        headers: [
          // Required for Firebase Google popups; never use plain same-origin.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        ],
      },
    ];
  },
};

export default nextConfig;
