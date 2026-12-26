import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false, inlineCss: true },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      { source: "/my-tickets", destination: "/my-events", permanent: false },
      { source: "/clmeet", destination: "/rep?event=cl-meet", permanent: false },
      { source: "/leaderboard", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;
