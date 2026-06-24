import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const publicReleaseOrigin = "https://www.stockzeo.com";
const localDevOrigins = ["localhost:3000", "127.0.0.1:3000", "192.168.1.202"];

const nextConfig: NextConfig = {
  allowedDevOrigins: localDevOrigins,
  poweredByHeader: false,
  turbopack: {
    root: projectRoot,
  },
  async headers() {
    const isDevelopment = process.env.NODE_ENV !== "production";
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
      : "";
    const connectSources = [
      "'self'",
      "https://finnhub.io",
      "https://query1.finance.yahoo.com",
      "https://vitals.vercel-insights.com",
    ];

    if (supabaseUrl) {
      connectSources.push(supabaseUrl);
    }
    connectSources.push(publicReleaseOrigin, "http://localhost:3000", "http://127.0.0.1:3000");

    const csp = [
      "default-src 'self'",
      "base-uri 'self'",
      `connect-src ${connectSources.join(" ")}`,
      "font-src 'self' https://fonts.gstatic.com",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "img-src 'self' data: blob: https:",
      "object-src 'none'",
      `script-src 'self' 'unsafe-inline' https://pagead2.googlesyndication.com https://va.vercel-scripts.com${
        isDevelopment ? " 'unsafe-eval'" : ""
      }`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    ].join("; ");

    return [
      {
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
        source: "/video/:path*",
      },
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
