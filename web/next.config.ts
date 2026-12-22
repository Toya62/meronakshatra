import type { NextConfig } from "next";

// Optional comma-separated preview hosts for local development, for example a
// tunnel or cloud preview hostname. Unset in normal dev and production runs.
const allowedDevOrigins = (process.env.NAKSHATRA_ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  /* Route handler handles /api/py/[...path] directly */
  // Hide the floating dev badge; it sits over the bottom action bar of the
  // edit-chart sheet and the mobile bottom navigation.
  devIndicators: false,
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
