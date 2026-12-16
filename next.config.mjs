/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    // Lint is run separately via `npm run lint` (0 errors). Skipping here avoids a
    // Next 15 FlatCompat serialization issue during build.
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
