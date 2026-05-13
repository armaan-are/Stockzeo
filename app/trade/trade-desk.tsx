"use client";

import type {
  AccountHolding,
  AccountPortfolio,
  AccountTrade,
} from "@/lib/trading/account";
import { useEffect, useMemo, useState, useTransition } from "react";

type AccountSnapshot = {
  holdings: AccountHolding[];
  portfolio: AccountPortfolio | null;
  trades: AccountTrade[];
};

type Quote = {
  change: number;
  changePercent: number;
  currentPrice: number;
  high: number;
  low: number;
  open: number;
  previousClose: number;
  symbol: string;
  timestamp: number;
};

type CompanyProfile = {
  country?: string;
  currency?: string;
  exchange?: string;
  finnhubIndustry?: string;
  ipo?: string;
  marketCapitalization?: number;
  name?: string;
  ticker?: string;
  weburl?: string;
};

type CandlePoint = {
  close: number;
  high: number;
  low: number;
  open: number;
  time: number;
  volume: number;
};

type NewsItem = {
  datetime: number;
  headline: string;
  id: number;
  source: string;
  summary: string;
  url: string;
};

type StockDetails = {
  candles: CandlePoint[];
  news: NewsItem[];
  profile: CompanyProfile;
  quote: Quote;
  warnings?: string[];
};

type ApiFailure = {
  error?: string;
};

type ChallengePortfolioResponse = AccountSnapshot["portfolio"] & {
  starting_cash?: number | null;
};

function formatCurrency(value: number) {
  if (!Number.isFinite(value)) {
    return "--";
  }

  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 2,
    style: "currency",
  }).format(value);
}

function formatCompactCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    notation: "compact",
    style: "currency",
  }).format(value);
}

function formatPercent(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function getChartModel(points: CandlePoint[]) {
  if (!points.length) {
    return {
      path: "",
      points: [] as { x: number; y: number }[],
      xTicks: [] as { label: string; x: number }[],
      yTicks: [] as { label: string; y: number }[],
    };
  }

  const width = 720;
  const height = 220;
  const left = 58;
  const right = 16;
  const top = 18;
  const bottom = 32;
  const values = points.map((point) => point.close);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = Math.max(max - min, 1);
  const usableWidth = width - left - right;
  const usableHeight = height - top - bottom;
  const coordinates = points.map((point, index) => {
    const x =
      points.length === 1
        ? left + usableWidth / 2
        : left + (index / (points.length - 1)) * usableWidth;
    const y = top + (1 - (point.close - min) / spread) * usableHeight;

    return { x, y };
  });
  const yValues = [max, min + spread / 2, min];
  const xIndexes = Array.from(new Set([0, Math.floor((points.length - 1) / 2), points.length - 1]));

  return {
    path: coordinates
      .map(
        (point, index) =>
          `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`
      )
      .join(" "),
    points: coordinates,
    xTicks: xIndexes.map((index) => ({
      label: new Date(points[index].time * 1000).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      x: coordinates[index].x,
    })),
    yTicks: yValues.map((value) => ({
      label: formatCurrency(value),
      y: top + (1 - (value - min) / spread) * usableHeight,
    })),
  };
}

export default function TradeDesk({
  challengeSlug,
  initialAccount,
  initialSymbol,
}: {
  challengeSlug?: string;
  initialAccount: AccountSnapshot;
  initialSymbol: string;
}) {
  const [account, setAccount] = useState(initialAccount);
  const selectedSymbol = initialSymbol;
  const [details, setDetails] = useState<StockDetails | null>(null);
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [orderMode, setOrderMode] = useState<"shares" | "dollars">("dollars");
  const [quantity, setQuantity] = useState("1");
  const [dollarAmount, setDollarAmount] = useState("100");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  const holding = account.holdings.find(
    (item) => item.symbol?.toUpperCase() === selectedSymbol
  );
  const cashBalance = Number(account.portfolio?.cash_balance ?? 0);
  const portfolioBalance = Number(account.portfolio?.total_value ?? 0);
  const chart = useMemo(
    () => getChartModel(details?.candles ?? []),
    [details?.candles]
  );
  const quantityNumber = Number(quantity);
  const dollarAmountNumber = Number(dollarAmount);
  const estimatedTotal =
    details && orderMode === "dollars"
      ? Number.isFinite(dollarAmountNumber)
        ? dollarAmountNumber
        : 0
      : Number.isFinite(quantityNumber) && details
        ? quantityNumber * details.quote.currentPrice
        : 0;
  const estimatedShares =
    details && orderMode === "dollars" && details.quote.currentPrice > 0
      ? Number.isFinite(dollarAmountNumber)
        ? dollarAmountNumber / details.quote.currentPrice
        : 0
      : quantityNumber;

  useEffect(() => {
    let ignore = false;

    async function loadDetails() {
      setMessage("");
      const response = await fetch(`/api/market/stocks/${selectedSymbol}`);
      const data = (await response.json()) as StockDetails & ApiFailure;

      if (!ignore) {
        if (!response.ok) {
          setMessage(data.error ?? "Unable to load stock details.");
          setDetails(null);
        } else {
          setDetails(data);
        }
      }
    }

    loadDetails();

    return () => {
      ignore = true;
    };
  }, [selectedSymbol]);

  function runTrade() {
    startTransition(async () => {
      setMessage("");

      const response = await fetch(
        challengeSlug ? `/api/challenges/${challengeSlug}/trade` : "/api/trade",
        {
        body: JSON.stringify({
          dollarAmount: dollarAmountNumber,
          orderMode,
          quantity: quantityNumber,
          side,
          symbol: selectedSymbol,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
        }
      );
      const data = (await response.json()) as {
        account?: AccountSnapshot;
        error?: string;
        snapshot?: {
          account: ChallengePortfolioResponse;
          holdings: AccountSnapshot["holdings"];
          trades: AccountSnapshot["trades"];
        };
      };
      const updatedAccount =
        data.account ??
        (data.snapshot
          ? {
              holdings: data.snapshot.holdings,
              portfolio: normalizeChallengePortfolio(data.snapshot.account),
              trades: data.snapshot.trades,
            }
          : null);

      if (!response.ok || !updatedAccount) {
        setMessage(data.error ?? "Trade failed.");
        return;
      }

      setAccount(updatedAccount);
      setMessage(
        `${side === "buy" ? "Bought" : "Sold"} ${Number(
          estimatedShares || 0
        ).toFixed(6)} ${selectedSymbol}.`
      );
    });
  }

  return (
    <div className="mt-8 grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="space-y-6">
        <section className="border-b border-white/10 pb-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-zinc-500">
                Symbol
              </p>
              <div className="mt-2 flex flex-wrap items-end gap-3">
                <h2 className="text-5xl font-bold tracking-tight">
                  {selectedSymbol}
                </h2>
                <p className="pb-2 text-sm font-bold text-zinc-400">
                  {details?.profile.name || "Loading company"}
                </p>
              </div>
            </div>

            <div className="text-left md:text-right">
              <p className="text-3xl font-bold">
                {details ? formatCurrency(details.quote.currentPrice) : "--"}
              </p>
              {details ? (
                <p
                  className={`mt-1 text-sm font-bold ${
                    details.quote.changePercent >= 0
                      ? "text-emerald-300"
                      : "text-red-300"
                  }`}
                >
                  {formatCurrency(details.quote.change)}{" "}
                  {formatPercent(details.quote.changePercent)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-6 h-64 overflow-hidden border-y border-white/10 bg-black/10">
            <svg
              aria-label={`${selectedSymbol} historical price chart`}
              className="h-full w-full"
              preserveAspectRatio="none"
              role="img"
              viewBox="0 0 720 220"
            >
              {chart.yTicks.map((tick) => (
                <line
                  key={tick.label}
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="1"
                  x1="58"
                  x2="704"
                  y1={tick.y}
                  y2={tick.y}
                />
              ))}
              <line
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="1"
                x1="58"
                x2="58"
                y1="18"
                y2="188"
              />
              <line
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="1"
                x1="58"
                x2="704"
                y1="188"
                y2="188"
              />
              {chart.yTicks.map((tick) => (
                <text
                  fill="rgba(255,255,255,0.55)"
                  fontSize="11"
                  fontWeight="700"
                  key={tick.label}
                  textAnchor="end"
                  x="50"
                  y={tick.y + 4}
                >
                  {tick.label}
                </text>
              ))}
              {chart.xTicks.map((tick) => (
                <text
                  fill="rgba(255,255,255,0.5)"
                  fontSize="11"
                  fontWeight="700"
                  key={`${tick.label}-${tick.x}`}
                  textAnchor="middle"
                  x={tick.x}
                  y="210"
                >
                  {tick.label}
                </text>
              ))}
              {chart.path ? (
                <path
                  d={chart.path}
                  fill="none"
                  stroke="#34d399"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="4"
                />
              ) : null}
              {chart.points.map((point) => (
                <circle
                  cx={point.x}
                  cy={point.y}
                  fill="#0B1426"
                  key={`${point.x}-${point.y}`}
                  r="4"
                  stroke="#34d399"
                  strokeWidth="2"
                />
              ))}
            </svg>
          </div>

          <div className="mt-5 grid gap-6 sm:grid-cols-4">
            <Metric
              compact
              label="Open"
              value={details ? formatCurrency(details.quote.open) : "--"}
            />
            <Metric
              compact
              label="Previous close"
              value={details ? formatCurrency(details.quote.previousClose) : "--"}
            />
            <Metric
              compact
              label="Day high"
              value={details ? formatCurrency(details.quote.high) : "--"}
            />
            <Metric
              compact
              label="Day low"
              value={details ? formatCurrency(details.quote.low) : "--"}
            />
          </div>
        </section>

        <section className="border-b border-white/10 pb-8">
          <h2 className="text-lg font-bold">Company profile</h2>
          <dl className="mt-4 max-w-2xl space-y-3 text-sm">
            <Info label="Exchange" value={details?.profile.exchange} />
            <Info label="Industry" value={details?.profile.finnhubIndustry} />
            <Info
              label="Market cap"
              value={
                details?.profile.marketCapitalization
                  ? formatCompactCurrency(details.profile.marketCapitalization * 1000000)
                  : undefined
              }
            />
            <Info label="IPO" value={details?.profile.ipo} />
            <Info label="Currency" value={details?.profile.currency} />
          </dl>
        </section>

        <section className="pb-8">
          <h2 className="text-lg font-bold">Latest news</h2>
          <div className="mt-4 divide-y divide-white/10">
            {details?.news.length ? (
              details.news.slice(0, 4).map((item) => (
                <a
                  className="block py-5 transition hover:bg-white/[0.03]"
                  href={item.url}
                  key={item.id}
                  rel="noreferrer"
                  target="_blank"
                >
                  <p className="text-sm font-bold">{item.headline}</p>
                  <p className="mt-2 line-clamp-2 text-xs font-semibold leading-5 text-zinc-500">
                    {item.summary}
                  </p>
                  <p className="mt-3 text-xs font-bold text-emerald-300">
                    {item.source}
                  </p>
                </a>
              ))
            ) : (
              <p className="text-sm font-semibold text-zinc-500">
                News will appear after market data loads.
              </p>
            )}
          </div>
        </section>
      </section>

      <aside className="space-y-6">
        <section className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
          <h2 className="text-lg font-bold">Order ticket</h2>
          <div className="mt-5 grid grid-cols-2 rounded-full bg-black/20 p-1 text-sm font-bold">
            {(["buy", "sell"] as const).map((option) => (
              <button
                className={`rounded-full px-4 py-2 transition ${
                  side === option
                    ? option === "buy"
                      ? "bg-emerald-300 text-black"
                      : "bg-red-300 text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
                key={option}
                onClick={() => setSide(option)}
                type="button"
              >
                {option === "buy" ? "Buy" : "Sell"}
              </button>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-2 rounded-full bg-black/20 p-1 text-sm font-bold">
            {(["dollars", "shares"] as const).map((mode) => (
              <button
                className={`rounded-full px-4 py-2 transition ${
                  orderMode === mode
                    ? "bg-white text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
                key={mode}
                onClick={() => setOrderMode(mode)}
                type="button"
              >
                {mode === "dollars" ? "Dollars" : "Shares"}
              </button>
            ))}
          </div>

          <label className="mt-5 block text-xs font-bold uppercase tracking-[0.16em] text-zinc-500">
            {orderMode === "dollars" ? "Amount" : "Shares"}
          </label>
          {orderMode === "dollars" ? (
            <input
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-lg font-bold outline-none transition focus:border-emerald-300"
              min="0"
              onChange={(event) => setDollarAmount(event.target.value)}
              step="0.01"
              type="number"
              value={dollarAmount}
            />
          ) : (
            <input
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-lg font-bold outline-none transition focus:border-emerald-300"
              min="0"
              onChange={(event) => setQuantity(event.target.value)}
              step="0.000001"
              type="number"
              value={quantity}
            />
          )}

          <div className="mt-5 space-y-3 text-sm font-bold">
            <Row label="Symbol" value={selectedSymbol} />
            <Row label="Available cash" value={formatCurrency(cashBalance)} />
            <Row
              label="Estimated price"
              value={details ? formatCurrency(details.quote.currentPrice) : "--"}
            />
            <Row label="Estimated total" value={formatCurrency(estimatedTotal)} />
            <Row
              label="Estimated shares"
              value={Number(estimatedShares || 0).toFixed(6)}
            />
            <Row
              label="Owned"
              value={`${Number(holding?.quantity ?? 0).toLocaleString()} shares`}
            />
          </div>

          <button
            className="mt-6 w-full rounded-xl bg-emerald-300 px-4 py-3 text-sm font-black text-black transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isPending || !details}
            onClick={runTrade}
            type="button"
          >
            {isPending ? "Working..." : `${side === "buy" ? "Buy" : "Sell"} ${selectedSymbol}`}
          </button>
          {message ? (
            <p className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3 text-sm font-bold text-zinc-200">
              {message}
            </p>
          ) : null}
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
          <h2 className="text-lg font-bold">Position</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <Row label="Portfolio" value={formatCurrency(portfolioBalance)} />
            <Row
              label="Owned"
              value={`${Number(holding?.quantity ?? 0).toLocaleString()} shares`}
            />
            <Row
              label="Avg cost"
              value={formatCurrency(Number(holding?.average_cost ?? 0))}
            />
            <Row
              label="Value"
              value={formatCurrency(
                Number(holding?.quantity ?? 0) *
                  Number(holding?.current_price ?? 0)
              )}
            />
          </dl>
        </section>
      </aside>
    </div>
  );
}

function normalizeChallengePortfolio(
  portfolio: ChallengePortfolioResponse
): AccountSnapshot["portfolio"] {
  if (!portfolio) {
    return null;
  }

  return {
    cash_balance: portfolio.cash_balance,
    daily_change_amount: portfolio.daily_change_amount ?? 0,
    daily_change_percent: portfolio.daily_change_percent ?? 0,
    realized_gain_loss: portfolio.realized_gain_loss,
    starting_balance: portfolio.starting_balance ?? portfolio.starting_cash ?? null,
    total_value: portfolio.total_value,
    unrealized_gain_loss: portfolio.unrealized_gain_loss,
  };
}

function Metric({
  compact,
  label,
  tone,
  value,
}: {
  compact?: boolean;
  label: string;
  tone?: "up" | "down";
  value: string;
}) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-500">
        {label}
      </p>
      <p
        className={`mt-2 font-bold ${
          compact ? "text-lg" : "text-2xl"
        } ${tone === "up" ? "text-emerald-300" : tone === "down" ? "text-red-300" : "text-white"}`}
      >
        {value}
      </p>
    </div>
  );
}

function Info({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="font-bold text-zinc-500">{label}</dt>
      <dd className="text-right font-bold text-zinc-200">{value || "--"}</dd>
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
