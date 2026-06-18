import SiteFooter from "@/components/site-footer";
import { getConfiguredAppOrigin } from "@/lib/app-url";
import type { Metadata } from "next";
import { Manrope, Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next"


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
  title: "Stockzeo",
  description: "A paper-trading stock simulator for learning the market without real money.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    description: "A paper-trading stock simulator for learning the market without real money.",
    siteName: "Stockzeo",
    title: "Stockzeo",
    type: "website",
    url: "/",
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
