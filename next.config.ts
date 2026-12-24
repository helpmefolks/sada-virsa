import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false, // no Next logo in the corner while developing
  // The painted lands hardly ever change, so browsers can keep them, and look for new ones in the background
  headers: async () => [{ source: "/land/:file", headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=604800" }] }],
  // Photos are shrunk in the browser first, so this is plenty
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};
export default config;
