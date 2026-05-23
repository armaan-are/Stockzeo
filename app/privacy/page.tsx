import { ContentContainer } from "@/components/content-container";
import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#0B1426] py-16 text-white">
      <ContentContainer width="form">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-300">
          Privacy
        </p>
        <h1 className="mt-3 text-5xl font-black tracking-tight">
          Privacy policy
        </h1>
        <div className="mt-8 space-y-5 text-sm font-semibold leading-7 text-zinc-300">
          <p>
            StockZeo stores account, trade, and watchlist data so the product can
            render your paper-trading experience. Authentication is handled
            through Supabase.
          </p>
          <p>
            Market data is fetched from third-party providers and may be cached
            temporarily on the server to improve speed and stay within provider
            limits.
          </p>
          <p>
            This app is for simulation and product evaluation. It is not intended
            to collect or process sensitive brokerage credentials.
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
