import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next"

export const metadata: Metadata = {
  title: {
    default: "StockZeo Support Docs",
    template: "%s | StockZeo Support Docs",
  },
  description: "Public help and safety docs for StockZeo.",
};

export default function SupportLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
