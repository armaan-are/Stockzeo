import { absoluteUrl, siteOrigin } from "@/app/seo";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    host: siteOrigin,
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/about",
        "/support",
        "/support/",
        "/marketing/",
        "/favicons/",
        "/manifest.webmanifest",
        "/ads.txt",
      ],
      disallow: [
        "/account",
        "/achievements",
        "/api/",
        "/auth/",
        "/challenges",
        "/dashboard",
        "/friends",
        "/login",
        "/reset-password",
        "/settings",
        "/signon",
        "/trade",
      ],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
