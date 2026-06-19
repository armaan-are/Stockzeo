import { ContentContainer } from "@/components/content-container";
import type { Metadata } from "next";
import logo from "@/images/logo.png";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  alternates: {
    canonical: "/about",
  },
  description:
    "Learn what StockZeo is: a paper-trading stock simulator for virtual portfolios, simulated market orders, stock discovery, and beginner investing practice.",
  title: "About the StockZeo Paper Trading Simulator",
};

const pillars = [
  {
    title: "Practice before pressure",
    body: "Stockzeo starts every trader with virtual capital so order flow, portfolio behavior, and trade history can be learned without a brokerage account.",
  },
  {
    title: "Server-trusted trading",
    body: "The frontend never decides execution price. API routes fetch market data, validate balances or share ownership, and then write trades.",
  },
  {
    title: "Mobile-first path",
    body: "The web app is shaped around route and data contracts that can later be shared with a React Native client.",
  },
];

const exclusions = [
  "No real brokerage execution",
  "No options or crypto trading",
  "No AI recommendations",
  "No websocket streaming in MVP",
];

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-[#f5f2ea] text-[#111913]">
      <section className="bg-[#101b2d] py-7 text-white">
        <ContentContainer width="marketing">
          <header className="flex items-center justify-between gap-5">
            <Link href="/">
              <Image alt="StockZeo" className="h-auto w-40" priority src={logo} />
            </Link>
            <nav className="flex items-center gap-5 text-sm font-extrabold text-white/70">
              <Link className="transition hover:text-white" href="/">
                Home
              </Link>
              <Link className="transition hover:text-white" href="/support">
                Support
              </Link>
            </nav>
          </header>
          <div className="grid gap-10 py-20 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
            <div>
              <p className="text-sm font-black uppercase tracking-[0.18em] text-emerald-200">
                About Stockzeo
              </p>
              <h1 className="mt-4 max-w-3xl text-5xl font-extrabold leading-[1.04] sm:text-6xl">
                A cleaner way to learn how paper portfolios move.
              </h1>
            </div>
            <p className="max-w-2xl text-lg font-semibold leading-8 text-white/68">
              StockZeo is a paper-trading workspace for students, new investors,
              and curious builders who want stock market practice without risking
              real money. The app focuses on authentication, virtual portfolios,
              stock discovery, simulated order validation, challenges, and clear
              account history.
            </p>
          </div>
        </ContentContainer>
      </section>

      <section className="py-16">
        <ContentContainer width="marketing">
          <div className="grid gap-4 md:grid-cols-3">
            {pillars.map((pillar) => (
              <article
                className="rounded-md border border-[#d9ddcf] bg-[#fbfaf5] p-6"
                key={pillar.title}
              >
                <h2 className="text-2xl font-extrabold">{pillar.title}</h2>
                <p className="mt-4 text-base font-semibold leading-7 text-[#59625a]">
                  {pillar.body}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-14 grid gap-10 lg:grid-cols-[1fr_420px]">
            <div>
              <h2 className="text-4xl font-extrabold">What the MVP includes</h2>
              <p className="mt-4 max-w-3xl text-lg font-semibold leading-8 text-[#59625a]">
                Users can sign up, receive a starter cash balance, search stocks,
                place market-only paper trades, inspect holdings, follow
                market moves, join challenge bankrolls, and unlock achievements as
                they build trading habits.
              </p>
            </div>
            <aside className="rounded-md bg-[#101b2d] p-6 text-white">
              <h3 className="text-xl font-extrabold">Excluded from MVP</h3>
              <div className="mt-5 space-y-3">
                {exclusions.map((item) => (
                  <p className="rounded-md bg-white/[0.06] px-4 py-3 text-sm font-bold text-white/76" key={item}>
                    {item}
                  </p>
                ))}
              </div>
            </aside>
          </div>
        </ContentContainer>
      </section>
    </main>
  );
}
