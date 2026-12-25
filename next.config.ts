import type { NextConfig } from "next";

// No other site can show this one inside its own page, and links to other sites don't say where people came from
const safety = {
  "Content-Security-Policy": "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

const config: NextConfig = {
  devIndicators: false, // no Next logo in the corner while developing
  // The painted lands hardly ever change, so browsers can keep them, and look for new ones in the background
  headers: async () => [
    { source: "/land/:file", headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=604800" }] },
    { source: "/:path*", headers: Object.entries(safety).map(([key, value]) => ({ key, value })) },
  ],
  // The packed tree for “Save as website” (src/saved) is read when someone saves one, so it goes along to the server
  outputFileTracingIncludes: { "/export": ["./.saved-site/**/*"] },
  // Photos are shrunk in the browser first, so this is plenty
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};
export default config;
