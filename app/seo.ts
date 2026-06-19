import { createAppUrl, getConfiguredAppOrigin } from "@/lib/app-url";

export const siteOrigin = getConfiguredAppOrigin();

export const seo = {
  appName: "StockZeo",
  description:
    "Practice paper trading with virtual cash, stock market charts, simulated orders, portfolio tracking, and beginner-friendly investing challenges.",
  keywords: [
    "StockZeo",
    "paper trading app",
    "stock market simulator",
    "stock trading simulator",
    "virtual stock trading",
    "investing game",
    "stock market game",
    "practice trading stocks",
    "beginner investing app",
    "simulated portfolio",
    "fantasy stock trading",
    "paper portfolio tracker",
  ],
  ogImage: createAppUrl("/marketing/stockzeo-dashboard.jpg"),
  url: siteOrigin,
};

export function jsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function absoluteUrl(path: string) {
  return createAppUrl(path);
}
