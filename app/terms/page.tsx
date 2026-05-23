import { ContentContainer } from "@/components/content-container";
import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#0B1426] py-16 text-white">
      <ContentContainer width="form">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-300">
          Terms
        </p>
        <h1 className="mt-3 text-5xl font-black tracking-tight">
          Terms of use
        </h1>
        <div className="mt-8 space-y-5 text-sm font-semibold leading-7 text-zinc-300">
          <p>
            StockZeo is a simulation environment. Nothing in the product should
            be treated as a live trading instruction, investment recommendation,
            or fiduciary service.
          </p>
          <p>
            Users are responsible for the information they enter and for how they
            interpret paper-trading results. Performance inside the app does not
            predict live market outcomes.
          </p>
          <p>
            Access may be limited by provider availability, authentication
            state, and market data rate limits.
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
