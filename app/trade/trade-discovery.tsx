"use client";

import type {
  AccountHolding,
  AccountPortfolio,
  AccountTrade,
} from "@/lib/trading/account";
import Link from "next/link";
import { useEffect, useState } from "react";

type AccountSnapshot = {
  holdings: AccountHolding[];
  portfolio: AccountPortfolio | null;
  trades: AccountTrade[];
};

type SearchResult = {
  description: string;
  displaySymbol: string;
  symbol: string;
  type: string;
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

type NewsItem = {
  datetime: number;
  headline: string;
  id: number;
  source: string;
  summary: string;
  url: string;
};

const browseGroups = [
  {
    label: "AI leaders",
    symbols: ["NVDA", "MSFT", "GOOGL", "META"],
  },
  {
    label: "Consumer giants",
    symbols: ["AAPL", "AMZN", "COST", "WMT"],
  },
  {
    label: "Financial bellwethers",
    symbols: ["JPM", "V", "MA", "BAC"],
  },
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

export default function TradeDiscovery({
  initialAccount,
}: {
  initialAccount: AccountSnapshot;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [trending, setTrending] = useState<TrendingStock[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);

  useEffect(() => {
    let ignore = false;

    async function loadDiscovery() {
      const [trendingResponse, newsResponse] = await Promise.all([
        fetch("/api/market/trending"),
        fetch("/api/market/news"),
      ]);
      const trendingData = (await trendingResponse.json()) as {
        stocks?: TrendingStock[];
      };
      const newsData = (await newsResponse.json()) as { news?: NewsItem[] };

      if (!ignore) {
        setTrending(trendingData.stocks ?? []);
        setNews(newsData.news ?? []);
      }
    }

    loadDiscovery();

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;

    async function search() {
      if (query.trim().length < 2) {
        setResults([]);
        return;
      }

      const response = await fetch(
        `/api/market/search?q=${encodeURIComponent(query)}`
      );
      const data = (await response.json()) as { results?: SearchResult[] };

      if (!ignore) {
        setResults(response.ok ? data.results ?? [] : []);
      }
    }

    const timeout = window.setTimeout(search, 250);

    return () => {
      ignore = true;
      window.clearTimeout(timeout);
    };
  }, [query]);

  return (
    <div className="mt-8 grid gap-10 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section>
        <div className="border-b border-white/10 pb-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
            Discover
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
            Browse markets, news, and trade ideas
          </h1>
          <div className="relative mt-7 max-w-3xl">
            <input
              className="w-full border-b border-white/20 bg-transparent px-0 py-4 text-xl font-bold outline-none transition placeholder:text-zinc-600 focus:border-emerald-300"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search stocks by ticker or company"
              value={query}
            />
            {results.length ? (
              <div className="absolute left-0 right-0 top-full z-10 border-x border-b border-white/10 bg-[#0B1426] shadow-2xl">
                {results.slice(0, 7).map((result) => (
                  <Link
                    className="flex items-center justify-between border-t border-white/10 px-4 py-3 transition hover:bg-white/[0.06]"
                    href={`/trade/${result.symbol}`}
                    key={`${result.symbol}-${result.description}`}
                  >
                    <span>
                      <span className="block font-bold">
                        {result.displaySymbol || result.symbol}
                      </span>
                      <span className="text-xs font-semibold text-zinc-500">
                        {result.description}
                      </span>
                    </span>
                    <span className="text-xs font-bold text-zinc-500">
                      {result.type}
                    </span>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <section className="border-b border-white/10 py-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-zinc-500">
                Internally tracked
              </p>
              <h2 className="mt-2 text-2xl font-bold">Trending stocks</h2>
            </div>
            <p className="hidden text-sm font-semibold text-zinc-500 sm:block">
              Updated from Finnhub quotes
            </p>
          </div>

          <div className="mt-5 flex gap-3 overflow-x-auto pb-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {trending.length ? (
              trending.map((stock) => (
                <Link
                  className="flex h-[126px] min-w-[148px] flex-col justify-between rounded-[9px] border border-[#242b3f] bg-[#181d2d] p-4 shadow-[0_10px_30px_rgba(0,0,0,0.18)] transition hover:border-white/15 hover:bg-[#1b2235]"
                  href={`/trade/${stock.symbol}`}
                  key={stock.symbol}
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
                          ? "text-emerald-300"
                          : "text-red-300"
                      }`}
                    >
                      {formatPercent(stock.changePercent)}
                    </p>
                  </div>
                  <div>
                    <p className="text-lg font-black">{stock.symbol}</p>
                    <p className="mt-1 truncate text-xs font-bold text-zinc-500">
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

        <section className="border-b border-white/10 py-8">
          <h2 className="text-2xl font-bold">Browse by theme</h2>
          <div className="mt-5 grid gap-8 md:grid-cols-3">
            {browseGroups.map((group) => (
              <div key={group.label}>
                <p className="text-sm font-bold uppercase tracking-[0.16em] text-zinc-500">
                  {group.label}
                </p>
                <div className="mt-4 divide-y divide-white/10">
                  {group.symbols.map((symbol) => (
                    <Link
                      className="flex items-center justify-between py-3 font-bold transition hover:text-emerald-300"
                      href={`/trade/${symbol}`}
                      key={symbol}
                    >
                      {symbol}
                      <span className="text-zinc-500">View</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="py-8">
          <h2 className="text-2xl font-bold">Market news</h2>
          <div className="mt-5 divide-y divide-white/10">
            {news.length ? (
              news.slice(0, 6).map((item) => (
                <a
                  className="block py-5 transition hover:bg-white/[0.03]"
                  href={item.url}
                  key={item.id}
                  rel="noreferrer"
                  target="_blank"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row">
                    <p className="max-w-2xl text-lg font-bold">
                      {item.headline}
                    </p>
                    <p className="text-sm font-bold text-emerald-300">
                      {item.source}
                    </p>
                  </div>
                  <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-zinc-500">
                    {item.summary}
                  </p>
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

      <aside className="space-y-6">
        <section className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
          <h2 className="text-lg font-bold">Account</h2>
          <div className="mt-4 space-y-3 text-sm font-bold">
            <Row
              label="Cash"
              value={formatCurrency(Number(initialAccount.portfolio?.cash_balance ?? 0))}
            />
            <Row
              label="Portfolio"
              value={formatCurrency(Number(initialAccount.portfolio?.total_value ?? 0))}
            />
            <Row
              label="Holdings"
              value={`${initialAccount.holdings.length.toLocaleString()} symbols`}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
          <h2 className="text-lg font-bold">Your holdings</h2>
          <div className="mt-4 space-y-3">
            {initialAccount.holdings.length ? (
              initialAccount.holdings.slice(0, 5).map((holding) => (
                <Link
                  className="flex items-center justify-between rounded-xl bg-white/[0.04] p-3 transition hover:bg-white/[0.08]"
                  href={`/trade/${holding.symbol}`}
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

        <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
          <h2 className="text-lg font-bold">Recent trades</h2>
          <div className="mt-4 space-y-3">
            {initialAccount.trades.length ? (
              initialAccount.trades.slice(0, 4).map((trade) => (
                <article className="rounded-xl bg-white/[0.04] p-3" key={trade.id}>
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
