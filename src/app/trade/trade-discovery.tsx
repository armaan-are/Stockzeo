"use client";

import type {
  AccountHolding,
  AccountPortfolio,
  AccountTrade,
} from "@/lib/trading/account";
import StockSearchBar from "@/components/stock-search-bar";
import Link from "next/link";
import { useEffect, useState } from "react";
import { guestPortfolioToAccountSnapshot } from "@/lib/guest/account";
import { loadGuestPortfolio, subscribeToGuestPortfolio } from "@/lib/guest/storage";

type AccountSnapshot = {
  holdings: AccountHolding[];
  portfolio: AccountPortfolio | null;
  trades: AccountTrade[];
};

type TrendingStock = {
  change: number;
  changePercent: number;
  exchange: string;
  logo: string;
  name: string;
  price: number;
  reason: string;
  sector: string;
  symbol: string;
};

type MarketMover = TrendingStock & {
  sparkline: number[];
};

type SpotlightStock = TrendingStock;

type DiscoveryRailStock = TrendingStock;

type NewsItem = {
  datetime: number;
  headline: string;
  id: number;
  image?: string;
  source: string;
  summary: string;
  url: string;
};

const fallbackSymbols = [
  "NVDA",
  "AAPL",
  "MSFT",
  "TSLA",
  "AMZN",
  "GOOGL",
  "META",
  "JPM",
];

function formatCurrency(value: number) {
  return value > 0
    ? new Intl.NumberFormat("en-US", {
        currency: "USD",
        maximumFractionDigits: 2,
        style: "currency",
      }).format(value)
    : "--";
}

function formatPercent(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function formatDateTime(timestamp: number) {
  return new Date(timestamp * 1000).toLocaleString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    day: "numeric",
  });
}

function getMutedGradient(symbol: string) {
  const palettes: Record<string, [string, string]> = {
    AAPL: ["#2a3a4d", "#1a232f"],
    NVDA: ["rgba(34, 197, 94, 0.24)", "rgba(34, 197, 94, 0.08)"],
    MSFT: ["#2c3644", "#1a212d"],
    TSLA: ["#3a2a2a", "#231717"],
    AMZN: ["#3a3126", "#241d14"],
    GOOGL: ["#2b2a3b", "#1b1a28"],
    META: ["#253448", "#1a2432"],
    JPM: ["#2c3340", "#1b2028"],
    V: ["#343040", "#211d2a"],
    MA: ["#3b2e28", "#261b16"],
  };

  const [from, to] = palettes[symbol] ?? ["#2a313d", "#1a1f27"];
  return `linear-gradient(145deg, ${from}, ${to})`;
}

function getMiniPath(values: number[]) {
  const width = 210;
  const height = 58;
  if (values.length < 2) return "";

  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = Math.max(max - min, 1);

  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - ((value - min) / spread) * height;
      return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

const railScrollbarClass =
  "overflow-x-auto pb-4 [scrollbar-color:rgba(148,163,184,0.42)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-400/40 [&::-webkit-scrollbar-thumb]:border [&::-webkit-scrollbar-thumb]:border-transparent hover:[&::-webkit-scrollbar-thumb]:bg-slate-300/55";
const discoveryCardClass =
  "min-w-[240px] rounded-[12px] border border-white/10 bg-white/[0.04] p-4 transition hover:bg-white/[0.07]";

export default function TradeDiscovery({
  challengeSlug,
  guestMode = false,
  initialAccount,
}: {
  challengeSlug?: string;
  guestMode?: boolean;
  initialAccount: AccountSnapshot;
}) {
  const [account, setAccount] = useState(initialAccount);
  const cashBalance = Number(account.portfolio?.cash_balance ?? 0);
  const portfolioBalance = Number(account.portfolio?.total_value ?? 0);
  const accountBalance = cashBalance + portfolioBalance;
  const [trending, setTrending] = useState<TrendingStock[]>([]);
  const [marketMovers, setMarketMovers] = useState<MarketMover[]>([]);
  const [spotlight, setSpotlight] = useState<SpotlightStock[]>([]);
  const [rails, setRails] = useState<Record<string, DiscoveryRailStock[]>>({});
  const [news, setNews] = useState<NewsItem[]>([]);

  useEffect(() => {
    let ignore = false;

    async function loadTrending() {
      const response = await fetch("/api/market/trending");
      const data = (await response.json()) as {
        spotlight?: SpotlightStock[];
        rails?: Record<string, DiscoveryRailStock[]>;
        stocks?: TrendingStock[];
      };

      if (!ignore) {
        setTrending(response.ok ? data.stocks ?? [] : []);
        setSpotlight(response.ok ? data.spotlight ?? [] : []);
        setRails(response.ok ? data.rails ?? {} : {});
      }
    }

    async function loadNews() {
      const response = await fetch("/api/market/news");
      const data = (await response.json()) as { news?: NewsItem[] };

      if (!ignore) {
        setNews(response.ok ? data.news ?? [] : []);
      }
    }

    async function loadMovers() {
      const response = await fetch("/api/market/movers");
      const data = (await response.json()) as { movers?: MarketMover[] };

      if (!ignore) {
        setMarketMovers(response.ok ? data.movers ?? [] : []);
      }
    }

    loadTrending();
    loadMovers();
    loadNews();

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (!guestMode) return;
    let active = true;

    async function refreshGuestAccount() {
      try {
        const stored = await loadGuestPortfolio();
        if (active) setAccount(guestPortfolioToAccountSnapshot(stored.state));
      } catch {
        // The page remains browsable when persistent storage is unavailable.
      }
    }

    refreshGuestAccount();
    const unsubscribe = subscribeToGuestPortfolio(refreshGuestAccount);

    return () => {
      active = false;
      unsubscribe();
    };
  }, [guestMode]);

  const movers = (marketMovers.length
    ? marketMovers
    : trending.length
    ? [...trending].sort((a, b) => b.changePercent - a.changePercent).slice(0, 8)
    : fallbackSymbols.map((symbol) => ({
        change: 0,
        changePercent: 0,
        exchange: "US",
        logo: "",
        name: symbol,
        price: 0,
        reason: "",
        sector: "",
        sparkline: [],
        symbol,
      }))) as MarketMover[];
  const tradeHref = (symbol: string) =>
    challengeSlug
      ? `/trade/${symbol}?challenge=${encodeURIComponent(challengeSlug)}`
      : `/trade/${symbol}`;

  return (
    <div className="mt-6 grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section>
        <div className="pb-8">
          <StockSearchBar getHref={tradeHref} />
        </div>

        <section className="py-8">
          <h2 className="text-2xl font-bold">Trending stocks</h2>
          <div className={`mt-5 flex gap-4 ${railScrollbarClass}`}>
            {trending.length ? (
              trending.map((stock) => (
                <Link
                  className="flex h-[186px] min-w-[198px] flex-col justify-between rounded-[10px] p-5 transition"
                  href={tradeHref(stock.symbol)}
                  key={stock.symbol}
                  style={{ background: getMutedGradient(stock.symbol) }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-[9px] bg-white">
                      {stock.logo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          alt=""
                          className="h-full w-full object-contain p-1"
                          src={stock.logo}
                        />
                      ) : (
                        <span className="text-sm font-black text-black">
                          {stock.symbol.slice(0, 2)}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs font-black ${
                        stock.changePercent >= 0
                          ? "text-[#22c55e]"
                          : "text-red-300"
                      }`}
                    >
                      {formatPercent(stock.changePercent)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xl font-black">{stock.symbol}</p>
                    <p className="mt-1 truncate text-xs font-bold text-zinc-400">
                      {stock.name}
                    </p>
                  </div>
                  <p className="text-sm font-black">
                    {formatCurrency(stock.price)}
                  </p>
                </Link>
              ))
            ) : (
              <p className="py-8 text-sm font-semibold text-zinc-500">
                Trending stocks are loading.
              </p>
            )}
          </div>
        </section>

        <section className="py-8">
          <h2 className="text-2xl font-bold">Top movers today</h2>
          <div
            className={`mt-5 flex gap-4 overflow-x-auto pb-3 [scrollbar-color:rgba(148,163,184,0.42)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-400/40 [&::-webkit-scrollbar-thumb]:border [&::-webkit-scrollbar-thumb]:border-transparent hover:[&::-webkit-scrollbar-thumb]:bg-slate-300/55`}
          >
            {movers.map((stock) => {
              const values = stock.sparkline ?? [];
              const path = getMiniPath(values);
              const tone =
                stock.changePercent >= 0 ? "#22c55e" : "rgba(248,113,113,0.9)";

              return (
                <Link
                  className="min-w-[254px] rounded-[12px] border border-white/10 bg-white/[0.035] p-4 transition hover:border-white/15 hover:bg-white/[0.065]"
                  href={tradeHref(stock.symbol)}
                  key={`${stock.symbol}-mover`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-lg font-black">{stock.symbol}</p>
                    <p
                      className={`text-sm font-black ${
                        stock.changePercent >= 0
                          ? "text-[#22c55e]"
                          : "text-red-300"
                      }`}
                    >
                      {formatPercent(stock.changePercent)}
                    </p>
                  </div>
                  <p className="mt-1 truncate text-xs font-bold text-zinc-500">
                    {stock.name}
                  </p>
                  <div className="mt-4 h-[58px] overflow-hidden rounded-lg bg-black/20">
                    {path ? (
                      <svg
                        className="h-full w-full"
                        preserveAspectRatio="none"
                        viewBox="0 0 210 58"
                      >
                        <path
                          d={`${path} L 210 58 L 0 58 Z`}
                          fill={
                            stock.changePercent >= 0
                              ? "rgba(34, 197, 94,0.12)"
                              : "rgba(248,113,113,0.12)"
                          }
                        />
                        <path
                          d={path}
                          fill="none"
                          stroke={tone}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="3"
                        />
                      </svg>
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs font-bold text-zinc-600">
                        Loading chart
                      </div>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-zinc-300">
                      {formatCurrency(stock.price)}
                    </p>
                    <p className="text-xs font-semibold text-zinc-600">
                      1D data
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="py-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">Take a look at</h2>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
              Fortune 500
            </p>
          </div>
          <div className={`mt-5 flex gap-4 ${railScrollbarClass}`}>
            {spotlight.length ? (
              spotlight.map((stock) => (
                <Link
                  className={discoveryCardClass}
                  href={tradeHref(stock.symbol)}
                  key={`${stock.symbol}-spotlight`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-[9px] bg-white">
                      {stock.logo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          alt=""
                          className="h-full w-full object-contain p-1"
                          src={stock.logo}
                        />
                      ) : (
                        <span className="text-sm font-black text-black">
                          {stock.symbol.slice(0, 2)}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs font-black ${
                        stock.changePercent >= 0
                          ? "text-[#22c55e]"
                          : "text-red-300"
                      }`}
                    >
                      {formatPercent(stock.changePercent)}
                    </p>
                  </div>
                  <p className="mt-4 text-lg font-black">{stock.symbol}</p>
                  <p className="mt-1 truncate text-xs font-bold text-zinc-500">
                    {stock.name}
                  </p>
                  <p className="mt-3 text-sm font-bold text-zinc-300">
                    {stock.sector}
                  </p>
                  <p className="mt-1 text-sm font-black">
                    {formatCurrency(stock.price)}
                  </p>
                </Link>
              ))
            ) : (
              <p className="py-8 text-sm font-semibold text-zinc-500">
                Spotlight names are loading.
              </p>
            )}
          </div>
        </section>

        <section className="py-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">Discover by sector</h2>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
              Curated rails
            </p>
          </div>
          <div className="mt-5 space-y-6">
            {Object.entries(rails).map(([railName, stocks]) => (
              <div key={railName}>
                <p className="text-sm font-black uppercase tracking-[0.16em] text-zinc-500">
                  {railName}
                </p>
                <div className={`mt-3 flex gap-3 ${railScrollbarClass}`}>
                  {stocks.map((stock) => (
                    <Link
                      className={discoveryCardClass}
                      href={tradeHref(stock.symbol)}
                      key={`${railName}-${stock.symbol}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-[9px] bg-white">
                          {stock.logo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              alt=""
                              className="h-full w-full object-contain p-1"
                              src={stock.logo}
                            />
                          ) : (
                            <span className="text-sm font-black text-black">
                              {stock.symbol.slice(0, 2)}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-xs font-black ${
                            stock.changePercent >= 0
                              ? "text-[#22c55e]"
                              : "text-red-300"
                          }`}
                        >
                          {formatPercent(stock.changePercent)}
                        </p>
                      </div>
                      <p className="mt-4 text-lg font-black">{stock.symbol}</p>
                      <p className="mt-1 truncate text-xs font-bold text-zinc-500">
                        {stock.name}
                      </p>
                      <p className="mt-3 text-sm font-bold text-zinc-300">
                        {stock.sector}
                      </p>
                      <p className="mt-1 text-sm font-black">
                        {formatCurrency(stock.price)}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="py-8">
          <h2 className="text-2xl font-bold">Market news</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {news.length ? (
              news.slice(0, 6).map((item) => (
                <a
                  className="group overflow-hidden rounded-[14px] border border-white/10 bg-white/[0.04] transition hover:bg-white/[0.07]"
                  href={item.url}
                  key={item.id}
                  rel="noreferrer"
                  target="_blank"
                >
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt=""
                      className="h-40 w-full object-cover opacity-85 transition group-hover:opacity-100"
                      src={item.image}
                    />
                  ) : (
                    <div className="h-40 bg-[linear-gradient(135deg,#111a2d,#1f314a)] p-5">
                      <div className="h-2 w-24 rounded-full bg-[#22c55e]" />
                      <div className="mt-5 h-2 w-4/5 rounded-full bg-white/25" />
                      <div className="mt-3 h-2 w-2/3 rounded-full bg-white/14" />
                    </div>
                  )}
                  <div className="p-5">
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-xs font-black uppercase tracking-[0.14em] text-[#22c55e]">
                        {item.source}
                      </p>
                      <p className="text-xs font-bold text-zinc-500">
                        {formatDateTime(item.datetime)}
                      </p>
                    </div>
                    <p className="mt-3 text-lg font-bold leading-6">
                      {item.headline}
                    </p>
                    <p className="mt-3 line-clamp-3 text-sm font-semibold leading-6 text-zinc-500">
                      {item.summary}
                    </p>
                  </div>
                </a>
              ))
            ) : (
              <p className="py-8 text-sm font-semibold text-zinc-500">
                Market news is loading.
              </p>
            )}
          </div>
        </section>
      </section>

      <aside className="self-start divide-y divide-white/10 rounded-2xl bg-[#191D2D] p-5 [&>section]:py-6 [&>section:first-child]:pt-0 [&>section:last-child]:pb-0">
        <section>
          <h2 className="text-lg font-bold">Account</h2>
          <div className="mt-4 space-y-3 text-sm font-bold">
            <Row
              label="Cash"
              value={formatCurrency(cashBalance)}
            />
            <Row
              label="Portfolio"
              value={formatCurrency(portfolioBalance)}
            />
            <Row
              label="Total account"
              value={formatCurrency(accountBalance)}
            />
            <Row
              label="Holdings"
              value={`${account.holdings.length.toLocaleString()} symbols`}
            />
          </div>
        </section>

        <section>
          <h2 className="text-lg font-bold">Your holdings</h2>
          <div className="mt-4 space-y-3">
            {account.holdings.length ? (
              account.holdings.slice(0, 5).map((holding) => (
                <Link
                  className="flex items-center justify-between rounded-xl p-3 transition hover:bg-white/[0.08]"
                  href={holding.symbol ? tradeHref(holding.symbol) : "/trade"}
                  key={holding.id}
                >
                  <span>
                    <span className="block font-bold">{holding.symbol}</span>
                    <span className="text-xs font-semibold text-zinc-500">
                      {Number(holding.quantity ?? 0).toLocaleString()} shares
                    </span>
                  </span>
                  <span className="text-sm font-bold">
                    {formatCurrency(
                      Number(holding.quantity ?? 0) *
                        Number(holding.current_price ?? 0)
                    )}
                  </span>
                </Link>
              ))
            ) : (
              <p className="text-sm font-semibold text-zinc-500">
                Bought stocks will appear here.
              </p>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-bold">Recent trades</h2>
          <div className="mt-4 space-y-3">
            {account.trades.length ? (
              account.trades.slice(0, 4).map((trade) => (
                <article className="rounded-xl p-3" key={trade.id}>
                  <p className="text-sm font-bold">
                    {trade.side === "sell" ? "Sold" : "Bought"} {trade.symbol}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-zinc-500">
                    {formatCurrency(Number(trade.total_amount ?? 0))}
                  </p>
                </article>
              ))
            ) : (
              <p className="text-sm font-semibold text-zinc-500">
                No trades yet.
              </p>
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-zinc-500">{label}</span>
      <span className="text-right text-zinc-100">{value}</span>
    </div>
  );
}
