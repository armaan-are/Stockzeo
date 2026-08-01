import AppSidebar from "@/components/app-sidebar";
import GuestDashboard from "@/components/guest-dashboard";
import { absoluteUrl, jsonLd, seo } from "@/app/seo";
import { isAnonymousUser } from "@/lib/auth/guest";
import { NVDA_DEMO_SNAPSHOT } from "@/lib/guest/generated/nvda-demo-snapshot";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
  description: seo.description,
  title: "StockZeo | Paper Trading App and Stock Market Simulator",
};

const demoMovers = [
  {
    changePercent: Number(
      (
        ((NVDA_DEMO_SNAPSHOT.latestPrice -
          NVDA_DEMO_SNAPSHOT.dailyCloses.at(-2)![1]) /
          NVDA_DEMO_SNAPSHOT.dailyCloses.at(-2)![1]) *
        100
      ).toFixed(2)
    ),
    name: "NVIDIA Corporation",
    price: NVDA_DEMO_SNAPSHOT.latestPrice,
    symbol: "NVDA",
  },
];

export default async function Home() {
  if (hasSupabaseConfig()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user && !isAnonymousUser(user)) {
      redirect("/dashboard");
    }
  }

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": absoluteUrl("/#organization"),
      name: "StockZeo",
      url: absoluteUrl("/"),
      logo: absoluteUrl("/favicons/android-chrome-512x512.png"),
      sameAs: [],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": absoluteUrl("/#website"),
      name: "StockZeo",
      url: absoluteUrl("/"),
      description: seo.description,
      publisher: {
        "@id": absoluteUrl("/#organization"),
      },
      inLanguage: "en-US",
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      "@id": absoluteUrl("/#app"),
      name: "StockZeo",
      applicationCategory: "FinanceApplication",
      applicationSubCategory: "Paper trading simulator",
      operatingSystem: "Web",
      url: absoluteUrl("/"),
      image: seo.ogImage,
      description: seo.description,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      featureList: [
        "Paper trading with virtual cash",
        "Stock search and market data",
        "Simulated buy and sell orders",
        "Portfolio and holdings tracking",
        "Beginner-friendly investing challenges",
      ],
      isAccessibleForFree: true,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Is StockZeo real trading?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "No. StockZeo is an educational paper-trading simulator. It does not execute live trades, open brokerage accounts, or move real money.",
          },
        },
        {
          "@type": "Question",
          name: "Can beginners practice stock trading on StockZeo?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. StockZeo gives users virtual cash, simulated orders, market data, and portfolio tracking so beginners can learn stock market mechanics without financial risk.",
          },
        },
        {
          "@type": "Question",
          name: "Is StockZeo an investing game?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "StockZeo uses game-like challenges, rankings, and achievements to make paper trading more engaging, while keeping the product clearly educational and simulated.",
          },
        },
      ],
    },
  ];

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }}
        type="application/ld+json"
      />
      <main className="min-h-screen bg-[#0B1426] text-white font-bold">
        <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
          <AppSidebar current="dashboard" guestMode />
          <GuestDashboard movers={demoMovers} />
        </div>
      </main>
    </>
  );
}
