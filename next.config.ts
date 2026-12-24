import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false, // no Next logo in the corner while developing
  // Photos are shrunk in the browser first, so this is plenty
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};
export default config;
