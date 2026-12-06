import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Keep the dev-only Next.js badge off the sidebar footer.
  devIndicators: { position: "bottom-right" },
  // The agents read their instructions from prompts/*.md at run time; ship them with the API.
  outputFileTracingIncludes: { "/api/generate": ["./prompts/**/*.md"] },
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
