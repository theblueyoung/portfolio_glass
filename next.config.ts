import type { NextConfig } from "next";

// GitHub Pages serves this repo at /portfolio_glass/. The Pages workflow sets PAGES_BASE_PATH;
// local dev and builds leave it empty, so nothing changes there.
const basePath = process.env.PAGES_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export", // fully static: the site runs in the browser, no server needed
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath }, // for plain <img> / fetch paths to files in /public
  trailingSlash: true,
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
