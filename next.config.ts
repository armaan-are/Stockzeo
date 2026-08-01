import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const localDevOrigins = ["localhost:3000", "127.0.0.1:3000", "192.168.1.202"];

const nextConfig: NextConfig = {
  allowedDevOrigins: localDevOrigins,
  poweredByHeader: false,
  turbopack: {
    root: projectRoot,
  },
  async headers() {
    const isDevelopment = process.env.NODE_ENV !== "production";
    const connectSources = [
      "'self'",
      "https://vitals.vercel-insights.com",
    ];

    if (isDevelopment) {
      connectSources.push(
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "ws://localhost:3000",
        "ws://127.0.0.1:3000"
      );
    }

    const csp = [
      "default-src 'self'",
      "base-uri 'self'",
      `connect-src ${connectSources.join(" ")}`,
      "font-src 'self' data:",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "frame-src 'none'",
      "img-src 'self' data: blob: https:",
      "manifest-src 'self'",
      "object-src 'none'",
      // Next 16 static output includes framework hydration scripts. Removing
      // unsafe-inline requires a nonce plus dynamic rendering; see the release
      // follow-up in docs/release.md.
      `script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com${
        isDevelopment ? " 'unsafe-eval'" : ""
      }`,
      "script-src-attr 'none'",
      "style-src 'self' 'unsafe-inline'",
      "worker-src 'self' blob:",
      ...(isDevelopment ? [] : ["upgrade-insecure-requests"]),
    ].join("; ");

    return [
      {
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
        source: "/(.*)",
      },
    ];
  },
};

export default nextConfig;
