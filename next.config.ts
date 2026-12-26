import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // For the Docker image: produces a self-contained server under .next/standalone.
  output: "standalone",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
