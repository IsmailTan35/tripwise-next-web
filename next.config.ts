import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker imajı için: .next/standalone altında kendi başına çalışan sunucu üretir.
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
