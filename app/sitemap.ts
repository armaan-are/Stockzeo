import { absoluteUrl } from "@/app/seo";
import { supportDocuments } from "@/lib/support/content";
import type { MetadataRoute } from "next";

const publicRoutes = [
  { path: "/", priority: 1, changeFrequency: "weekly" as const },
  { path: "/about", priority: 0.72, changeFrequency: "monthly" as const },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const supportRoutes = supportDocuments.map((document) => ({
    url: absoluteUrl(document.path ? `/support/${document.path}` : "/support"),
    lastModified,
    changeFrequency: "monthly" as const,
    priority: document.path ? 0.64 : 0.78,
  }));

  return [
    ...publicRoutes.map((route) => ({
      url: absoluteUrl(route.path),
      lastModified,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),
    ...supportRoutes,
  ];
}
