import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  output: process.env.VERCEL ? undefined : "standalone",
  images: {
    unoptimized: true,
  },
  async redirects() {
    if (!process.env.VERCEL) return [];
    return [
      { source: "/", destination: "/order", permanent: false },
      { source: "/order/order", destination: "/order", permanent: false },
      { source: "/menu", destination: "/order", permanent: false },
      { source: "/inventory", destination: "/order", permanent: false },
      { source: "/expenses", destination: "/order", permanent: false },
      { source: "/reports", destination: "/order", permanent: false },
      { source: "/settings", destination: "/order", permanent: false },
      { source: "/customers", destination: "/order", permanent: false },
      { source: "/invoices", destination: "/order", permanent: false },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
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
