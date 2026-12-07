import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Keep the dev-only Next.js badge off the sidebar footer.
  devIndicators: { position: "bottom-right" },
  // Files read at run time on the server: the agents' instructions (prompts/*.md) and the
  // guides that ship with the site (data/guides/*.json). Ship them with every server route.
  outputFileTracingIncludes: { "/*": ["./prompts/**/*.md", "./data/guides/*.json"] },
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
