import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-XSS-Protection", value: "1; mode=block" }
];

const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  cacheComponents: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  webpack: (config, { dev }) => {
    const tailwindLoader = {
      loader: require.resolve("@tailwindcss/turbopack"),
      options: {
        base: process.cwd(),
        optimize: !dev,
      },
    };
    const attachLoader = (rules: any[]) => {
      for (const rule of rules) {
        if (!rule || typeof rule !== "object") continue;
        if (Array.isArray(rule.oneOf)) {
          attachLoader(rule.oneOf);
        }
        if (Array.isArray(rule.rules)) {
          attachLoader(rule.rules);
        }
        if (Array.isArray(rule.use)) {
          const hasPostcss = rule.use.some(
            (u: any) => typeof u === "object" && typeof u?.loader === "string" && u.loader.includes("postcss-loader")
          );
          if (hasPostcss) {
            rule.use.push(tailwindLoader);
          }
        }
      }
    };
    if (Array.isArray(config.module?.rules)) {
      attachLoader(config.module.rules);
    }
    return config;
  },
};

export default nextConfig;
