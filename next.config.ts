import type { NextConfig } from "next";

const pagesStatic = process.env.PAGES_STATIC === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(pagesStatic
    ? {
        output: "export",
        basePath: "/2026",
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
