"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type TrendingStock = {
  changePercent: number;
  name: string;
  price: number;
  symbol: string;
};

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

export default function DashboardMoversCard() {
  const [movers, setMovers] = useState<TrendingStock[]>([]);

  useEffect(() => {
    let ignore = false;

    async function loadMovers() {
      const response = await fetch("/api/market/trending");
      const data = (await response.json()) as { stocks?: TrendingStock[] };
      const stocks = data.stocks ?? [];

      if (!ignore) {
        setMovers(
          response.ok
            ? [...stocks]
                .sort((left, right) => right.changePercent - left.changePercent)
                .slice(0, 3)
            : []
        );
      }
    }

    loadMovers();

    return () => {
      ignore = true;
    };
  }, []);

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Today movers</h2>
        <Link className="text-xs font-bold text-[#579EBF]" href="/trade">
          Trade
        </Link>
      </div>
      <div className="mt-4 space-y-3">
        {movers.length ? (
          movers.map((stock) => (
            <Link
              className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] p-3 transition hover:bg-white/[0.08]"
              href={`/trade/${stock.symbol}`}
              key={stock.symbol}
            >
              <span className="min-w-0">
                <span className="block text-sm font-black">{stock.symbol}</span>
                <span className="block truncate text-xs font-semibold text-zinc-500">
                  {stock.name}
                </span>
              </span>
              <span className="text-right">
                <span
                  className={`block text-sm font-black ${
                    stock.changePercent >= 0 ? "text-emerald-300" : "text-red-300"
                  }`}
                >
                  {formatPercent(stock.changePercent)}
                </span>
                <span className="block text-xs font-semibold text-zinc-500">
                  {formatCurrency(stock.price)}
                </span>
              </span>
            </Link>
          ))
        ) : (
          <p className="text-sm font-semibold text-zinc-500">
            Movers are loading.
          </p>
        )}
      </div>
    </section>
  );
}
