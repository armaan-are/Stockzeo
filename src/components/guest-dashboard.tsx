"use client";

import { ContentContainer } from "@/components/content-container";
import DashboardMoversCard, {
  type DashboardMover,
} from "@/components/dashboard-movers-card";
import PerformanceChart, {
  type PerformanceChartRange,
} from "@/components/performance-chart";
import {
  FeatureIconGraphic,
  type FeatureIcon,
} from "@/components/public-competitive-section";
import StockSearchBar from "@/components/stock-search-bar";
import StockzeoLogo from "@/components/stockzeo-logo";
import homeDeviceMockup from "@/images/home-device-mockup.png";
import {
  getGuestPortfolioMetrics,
  type GuestPortfolioState,
} from "@/lib/guest/portfolio";
import {
  getNvdaDemoChartPoints,
  isUntouchedNvdaDemoPortfolio,
} from "@/lib/guest/nvda-demo-market";
import {
  loadGuestPortfolio,
  subscribeToGuestPortfolio,
} from "@/lib/guest/storage";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const historyRanges: { label: string; value: PerformanceChartRange }[] = [
  { label: "1D", value: "1d" },
  { label: "5D", value: "5d" },
  { label: "1W", value: "1w" },
  { label: "1M", value: "1m" },
  { label: "3M", value: "3m" },
  { label: "1YR", value: "1y" },
  { label: "All", value: "all" },
  { label: "Custom", value: "custom" },
];

const rangeDays: Partial<Record<PerformanceChartRange, number>> = {
  "1d": 1,
  "5d": 5,
  "1w": 7,
  "1m": 30,
  "3m": 90,
  "1y": 365,
};

const guestInfoFeatures: Array<{ icon: FeatureIcon; label: string }> = [
  { icon: "wallet", label: "Virtual cash" },
  { icon: "trade", label: "Simulated trades" },
  { icon: "chart", label: "Track progress" },
  { icon: "shield", label: "No real money" },
];

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    style: "currency",
  }).format(value);
}

function formatPercent(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

export default function GuestDashboard({ movers }: { movers: DashboardMover[] }) {
  const [portfolio, setPortfolio] = useState<GuestPortfolioState | null>(null);
  const [storageError, setStorageError] = useState("");
  const [selectedRange, setSelectedRange] =
    useState<PerformanceChartRange>("3m");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [showHowItWorksNotice, setShowHowItWorksNotice] = useState(true);

  useEffect(() => {
    let active = true;

    async function refresh() {
      try {
        const stored = await loadGuestPortfolio();
        if (active) {
          setPortfolio(stored.state);
          setStorageError("");
        }
      } catch {
        if (active) {
          setStorageError(
            "Persistent browser storage is unavailable. You can browse stocks, but guest trades cannot be saved on this device."
          );
        }
      }
    }

    refresh();
    const unsubscribe = subscribeToGuestPortfolio(refresh);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const metrics = useMemo(
    () => (portfolio ? getGuestPortfolioMetrics(portfolio) : null),
    [portfolio]
  );
  const chartPoints = useMemo(() => {
    if (portfolio && isUntouchedNvdaDemoPortfolio(portfolio)) {
      return getNvdaDemoChartPoints(selectedRange, customFrom, customTo);
    }

    const points = (portfolio?.history ?? []).map((point) => ({
      timestamp: new Date(`${point.recordedOn}T12:00:00Z`).getTime(),
      value: point.totalValue,
    }));

    if (selectedRange === "all") return points;
    if (selectedRange === "custom") {
      const from = customFrom ? new Date(`${customFrom}T00:00:00Z`).getTime() : 0;
      const to = customTo
        ? new Date(`${customTo}T23:59:59Z`).getTime()
        : Number.POSITIVE_INFINITY;
      return points.filter((point) => point.timestamp >= from && point.timestamp <= to);
    }

    const days = rangeDays[selectedRange] ?? 90;
    const latest = points.at(-1)?.timestamp ?? 0;
    const cutoff = latest - days * 86_400_000;
    return points.filter((point) => point.timestamp >= cutoff);
  }, [customFrom, customTo, portfolio, selectedRange]);

  const holdingsValue = metrics?.holdingsValue ?? 803.24;
  const cashBalance = portfolio?.cashBalance ?? 194.88;
  const accountBalance = metrics?.accountValue ?? 998.12;
  const previousValue = portfolio?.history.at(-2)?.totalValue ?? accountBalance;
  const dailyChangeAmount = Number((accountBalance - previousValue).toFixed(2));
  const dailyChangePercent = previousValue
    ? Number(((dailyChangeAmount / previousValue) * 100).toFixed(2))
    : 0;
  const sortedHoldings = [...(portfolio?.holdings ?? [])].sort(
    (left, right) =>
      right.quantity * right.currentPrice - left.quantity * left.currentPrice
  );
  const biggestHolding = sortedHoldings[0];
  const signupHref = "/login?mode=signup&next=/dashboard";

  return (
    <div className="min-w-0">
      <ContentContainer className="pb-28 pt-6 lg:pb-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            {getGreeting()}
          </h1>
          <div className="flex flex-wrap gap-2">
            <Link
              className="rounded-full border border-white/15 px-4 py-2 text-sm text-zinc-200 transition hover:bg-white/10"
              href="/login?next=/dashboard"
            >
              Sign in
            </Link>
            <Link
              className="rounded-full bg-[#22c55e] px-4 py-2 text-sm font-black text-[#07101F] transition hover:brightness-110"
              href={signupHref}
            >
              Create account
            </Link>
          </div>
        </header>

        <div className="mt-6">
          <StockSearchBar />
        </div>

        {storageError ? (
          <p className="mt-4 rounded-xl border border-amber-300/30 bg-amber-300/10 p-4 text-sm text-amber-100">
            {storageError}
          </p>
        ) : null}

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)]">
          <section>
            <section className="py-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl font-bold">My Performance</h2>
                <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
                  {historyRanges.map((range) => (
                    <button
                      className={`flex min-h-10 min-w-12 shrink-0 items-center justify-center rounded-[10px] border px-3 py-2 text-[11px] font-extrabold transition ${
                        selectedRange === range.value
                          ? "border-[#22c55e]/40 bg-[#22c55e]/15 text-[#22c55e]"
                          : "border-white/[0.07] text-[#7F8A9F] hover:border-white/15 hover:text-white"
                      }`}
                      key={range.value}
                      onClick={() => setSelectedRange(range.value)}
                      type="button"
                    >
                      {range.label}
                    </button>
                  ))}
                </div>
              </div>

              {selectedRange === "custom" ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-black text-zinc-500">
                    From
                    <input
                      className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white"
                      onChange={(event) => setCustomFrom(event.target.value)}
                      type="date"
                      value={customFrom}
                    />
                  </label>
                  <label className="text-xs font-black text-zinc-500">
                    To
                    <input
                      className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white"
                      onChange={(event) => setCustomTo(event.target.value)}
                      type="date"
                      value={customTo}
                    />
                  </label>
                </div>
              ) : null}

              <PerformanceChart
                ariaLabel="Historical NVIDIA simulated portfolio balance chart"
                className="mt-4 h-[315px] overflow-hidden border-y border-white/10 bg-black/10"
                compressTime
                fillColor="#22c55e"
                gradientId="guestDashboardPerformanceFill"
                lineColor="#22c55e"
                nativeMobileStyle
                points={chartPoints}
                preserveAspectRatio="none"
                range={selectedRange}
              />

              {showHowItWorksNotice ? (
                <div className="mt-3 flex items-start justify-between gap-4 border border-[#22c55e]/20 bg-[#22c55e]/[0.07] px-4 py-3 text-xs font-medium leading-5 text-zinc-300">
                  <p>
                    How it works: start with this simulated NVIDIA holding and virtual cash, search for a stock, open its trade page, and place a simulated buy or sell order. Create an account whenever you want to save your progress. StockZeo never places real-money trades.
                  </p>
                  <button
                    aria-label="Dismiss how StockZeo works notice"
                    className="shrink-0 text-lg leading-none text-zinc-400 transition hover:text-white"
                    onClick={() => setShowHowItWorksNotice(false)}
                    type="button"
                  >
                    ×
                  </button>
                </div>
              ) : null}
            </section>

            <section className="py-8">
              <h2 className="text-2xl font-bold">Securities Balance</h2>
              <div className="mt-1 flex flex-wrap items-start justify-between gap-4">
                <p className="mt-2 text-5xl font-semibold tracking-tight text-[#22c55e]/60 sm:text-6xl">
                  {formatCurrency(holdingsValue)}
                </p>
                <div
                  className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${
                    dailyChangeAmount >= 0
                      ? "bg-[#22c55e]/10 text-[#22c55e]"
                      : "bg-red-400/10 text-red-300"
                  }`}
                >
                  <Image
                    alt=""
                    aria-hidden="true"
                    className="h-8 w-8 [image-rendering:pixelated]"
                    height={32}
                    src={
                      dailyChangeAmount >= 0
                        ? "/icons/stockzeo-pixel/context-gain.png"
                        : "/icons/stockzeo-pixel/context-loss.png"
                    }
                    unoptimized
                    width={32}
                  />
                  {dailyChangeAmount >= 0 ? "+" : ""}
                  {formatCurrency(dailyChangeAmount)} {formatPercent(dailyChangePercent)}
                </div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <BalanceMetric label="Cash" value={formatCurrency(cashBalance)} />
                <BalanceMetric
                  label="Total account"
                  value={formatCurrency(accountBalance)}
                />
              </div>
            </section>

            <section className="py-8">
              <h2 className="text-2xl font-bold">Quick Actions</h2>
              <div className="mt-5 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
                <GuestAction
                  href={signupHref}
                  icon="/icons/stockzeo-pixel/action-add-cash.png"
                  label="Add cash"
                />
                <GuestAction
                  href="/trade"
                  icon="/icons/stockzeo-pixel/action-trade.png"
                  label="Trade"
                />
                <GuestAction
                  href="/trade/NVDA"
                  icon="/icons/stockzeo-pixel/action-withdraw.png"
                  label="Sell holdings"
                />
                <GuestAction
                  href={signupHref}
                  icon="/icons/stockzeo-pixel/action-history.png"
                  label="History"
                />
              </div>
            </section>

            <section className="grid gap-6 py-8 lg:grid-cols-2">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-xl font-bold">Holdings preview</h2>
                  <p className="text-xs font-semibold text-[#579EBF]">
                    {sortedHoldings.length} total
                  </p>
                </div>
                <div className="mt-4 space-y-3">
                  {sortedHoldings.map((holding) => (
                    <Link
                      className="flex items-center justify-between gap-4 py-3 transition hover:bg-white/[0.03]"
                      href={`/trade/${holding.symbol}`}
                      key={holding.symbol}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] bg-white text-xs font-black text-black">
                          NV
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold">{holding.symbol}</span>
                          <span className="block truncate text-xs text-zinc-500">
                            {holding.companyName}
                          </span>
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="block font-semibold">
                          {formatCurrency(holding.quantity * holding.currentPrice)}
                        </span>
                        <span
                          className={`text-xs ${
                            holding.dailyChangePercent >= 0
                              ? "text-[#22c55e]"
                              : "text-red-300"
                          }`}
                        >
                          {formatPercent(holding.dailyChangePercent)}
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-xl font-bold">Recent activity</h2>
                  <p className="text-xs font-semibold text-[#579EBF]">Latest trades</p>
                </div>
                <div className="mt-4 space-y-3">
                  {(portfolio?.trades ?? []).slice(0, 5).map((trade) => (
                    <article className="py-3" key={trade.clientOrderId}>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-semibold">
                            {trade.side === "sell" ? "Sold" : "Bought"}{" "}
                            {trade.quantity} {trade.symbol}
                          </p>
                          <p className="mt-1 text-xs text-zinc-500">
                            At {formatCurrency(trade.price)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-zinc-200">
                            -{formatCurrency(trade.totalAmount)}
                          </p>
                          <p className="mt-1 text-xs text-zinc-500">
                            {new Date(trade.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          </section>

          <div className="contents xl:block xl:min-w-0 xl:self-start xl:space-y-5">
            <section className="order-first overflow-hidden rounded-2xl bg-[#191D2D] p-4 shadow-[0_20px_50px_rgba(0,0,0,0.24)] xl:order-none">
                <StockzeoLogo className="w-32" priority />
                <div className="mt-4 grid grid-cols-[minmax(0,1fr)_88px] items-center gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold leading-tight text-white">
                      How StockZeo works
                    </h2>
                    <p className="mt-2 text-sm font-semibold leading-6 text-white/60">
                      Start with $1,000 in virtual cash, practice stock orders, and watch each choice change your portfolio.
                    </p>
                  </div>
                  <Image
                    alt="StockZeo portfolio dashboard shown on a phone"
                    className="h-auto w-[88px] drop-shadow-[0_16px_30px_rgba(0,0,0,0.35)]"
                    priority
                    sizes="88px"
                    src={homeDeviceMockup}
                  />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {guestInfoFeatures.map((feature) => (
                    <div
                      className="min-w-0 text-[#22c55e]"
                      key={feature.label}
                    >
                      <FeatureIconGraphic className="h-7 w-7" icon={feature.icon} />
                      <p className="mt-2 text-xs font-extrabold leading-5 text-white/72">
                        {feature.label}
                      </p>
                    </div>
                  ))}
                </div>
            </section>

            <aside className="divide-y divide-white/10 rounded-2xl bg-[#191D2D] p-5 [&>section]:py-6 [&>section:first-child]:pt-0 [&>section:last-child]:pb-0">
            <section>
              <h2 className="text-lg font-semibold">Biggest holding</h2>
              {biggestHolding ? (
                <Link
                  className="mt-4 flex items-center justify-between gap-4 rounded-xl p-4 transition hover:bg-white/[0.08]"
                  href={`/trade/${biggestHolding.symbol}`}
                >
                  <span>
                    <span className="block text-lg font-black">
                      {biggestHolding.symbol}
                    </span>
                    <span className="text-xs font-semibold text-zinc-500">
                      {biggestHolding.companyName}
                    </span>
                  </span>
                  <span className="text-right text-sm font-black">
                    {formatCurrency(
                      biggestHolding.quantity * biggestHolding.currentPrice
                    )}
                  </span>
                </Link>
              ) : null}
            </section>

            <DashboardMoversCard movers={movers} />

            <section>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Challenges</h2>
                  <p className="mt-1 text-xs text-zinc-500">
                    Active mission balances and rank progression
                  </p>
                </div>
                <Link className="text-xs font-semibold text-[#22c55e]" href={signupHref}>
                  Browse
                </Link>
              </div>
              <div className="mt-4 rounded-2xl bg-white/[0.03] p-3 text-sm text-zinc-500">
                <p>Create an account to enter missions and track separate challenge bankrolls.</p>
                <Link className="mt-2 inline-flex text-[#22c55e]" href={signupHref}>
                  Create account
                </Link>
              </div>
            </section>

            <section>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Collectibles</h2>
                <span className="text-xs text-[#22c55e]">0/0</span>
              </div>
              <Link className="mt-4 inline-flex text-xs font-semibold text-[#22c55e]" href={signupHref}>
                View achievements
              </Link>
              <div className="mt-4 h-1 overflow-hidden bg-white/10" />
              <p className="mt-4 text-sm text-zinc-500">
                Create an account to unlock achievements.
              </p>
            </section>
            </aside>
          </div>
        </div>
      </ContentContainer>
    </div>
  );
}

function BalanceMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-black text-[#71717C]">{value}</p>
    </div>
  );
}

function GuestAction({
  href,
  icon,
  label,
}: {
  href: string;
  icon: string;
  label: string;
}) {
  return (
    <Link
      className="flex aspect-square flex-col items-start justify-between rounded-[15px] bg-[#181d2d] p-5 text-left transition duration-200 hover:bg-[#1f2638]"
      href={href}
    >
      <Image
        alt=""
        aria-hidden="true"
        className="h-12 w-12 [image-rendering:pixelated]"
        height={48}
        src={icon}
        unoptimized
        width={48}
      />
      <span className="block text-xl font-black leading-none text-white">{label}</span>
    </Link>
  );
}
