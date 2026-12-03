import type { NextConfig } from "next";
import {
  buildContentSecurityPolicy,
  STATIC_SECURITY_HEADERS,
} from "./lib/security/csp";

const isDev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["@node-rs/argon2"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
  async headers() {
    return [
      // Every route: HSTS, nosniff, referrer and permissions policies, framing.
      {
        source: "/:path*",
        headers: STATIC_SECURITY_HEADERS.map(({ key, value }) => ({
          key,
          value,
        })),
      },
      // Public pages are prerendered, so they get the allowlist CSP. /admin is
      // dynamic and gets a per-request nonce CSP from proxy.ts instead; the
      // negative lookahead keeps the two policies from stacking on one response.
      {
        source: "/((?!admin(?:/|$)).*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: buildContentSecurityPolicy({ mode: "static", isDev }),
          },
        ],
      },
    ];
  },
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
