import type { NextConfig } from "next";

const config: NextConfig = {
  // Photos are shrunk in the browser first, so this is plenty
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};
export default config;
