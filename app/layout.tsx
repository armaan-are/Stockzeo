import SiteFooter from "@/components/site-footer";
import { getConfiguredAppOrigin } from "@/lib/app-url";
import type { Metadata } from "next";
import { Manrope, Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next"
import { seo } from "./seo";


const plusJakarta = Plus_Jakarta_Sans({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "700", "800"],
});

const manrope = Manrope({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-manrope",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(getConfiguredAppOrigin()),
  applicationName: seo.appName,
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: seo.appName,
  },
  category: "finance",
  creator: "StockZeo",
  description: seo.description,
  keywords: seo.keywords,
  publisher: "StockZeo",
  title: {
    default: "StockZeo | Paper Trading App and Stock Market Simulator",
    template: "%s | StockZeo",
  },
  alternates: {
    canonical: "/",
  },
  icons: {
    apple: "/favicons/apple-touch-icon.png",
    icon: [
      { sizes: "16x16", url: "/favicons/favicon-16x16.png" },
      { sizes: "32x32", url: "/favicons/favicon-32x32.png" },
      { url: "/favicon.ico" },
    ],
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    description: seo.description,
    images: [
      {
        alt: "StockZeo paper trading dashboard with portfolio performance and market data",
        height: 731,
        url: seo.ogImage,
        width: 1487,
      },
    ],
    locale: "en_US",
    siteName: "StockZeo",
    title: "StockZeo | Paper Trading App and Stock Market Simulator",
    type: "website",
    url: "/",
  },
  robots: {
    follow: true,
    googleBot: {
      follow: true,
      index: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
    index: true,
  },
  twitter: {
    card: "summary_large_image",
    description: seo.description,
    images: [seo.ogImage],
    title: "StockZeo | Paper Trading App and Stock Market Simulator",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${manrope.variable} h-full antialiased`}
    >
      <body className="flex min-h-screen flex-col">
        <Script
          id="google-adsense-verification"
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5084649598178223"
          crossOrigin="anonymous"
          strategy="beforeInteractive"
        />
        <div className="flex-1">{children}</div>
        <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}
