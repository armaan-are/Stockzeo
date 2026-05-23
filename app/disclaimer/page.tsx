import { ContentContainer } from "@/components/content-container";
import Link from "next/link";

export default function DisclaimerPage() {
  return (
    <main className="min-h-screen bg-[#0B1426] py-16 text-white">
      <ContentContainer width="form">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-300">
          Disclaimer
        </p>
        <h1 className="mt-3 text-5xl font-black tracking-tight">
          Market data disclaimer
        </h1>
        <div className="mt-8 space-y-5 text-sm font-semibold leading-7 text-zinc-300">
          <p>
            Quotes, company profiles, charts, and news are sourced from external
            market-data providers and can be delayed, incomplete, unavailable, or
            temporarily cached.
          </p>
          <p>
            Data shown in StockZeo is for educational product use and should not
            be relied on for live execution decisions.
          </p>
          <p>
            Provider plan limits and outages may affect availability of specific
            endpoints such as historical candles or news.
          </p>
        </div>
        <Link
          className="mt-10 inline-flex rounded-full border border-white/10 px-5 py-3 text-sm font-black text-zinc-200 transition hover:bg-white/10"
          href="/dashboard"
        >
          Back to app
        </Link>
      </ContentContainer>
    </main>
  );
}
