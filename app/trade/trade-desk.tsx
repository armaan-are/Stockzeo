"use client";

import type {
  AccountHolding,
  AccountPortfolio,
  AccountTrade,
} from "@/lib/trading/account";
import CashOutButton from "@/components/cash-out-button";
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

type ChartPoint = {
  close: number;
  time: number;
  x: number;
  y: number;
};

type ChartRange =
  | "1d"
  | "1w"
  | "1m"
  | "3m"
  | "6m"
  | "ytd"
  | "1y"
  | "2y"
  | "5y"
  | "10y"
  | "all"
  | "custom";

const chartRanges: { label: string; value: ChartRange }[] = [
  { label: "1D", value: "1d" },
  { label: "1W", value: "1w" },
  { label: "1M", value: "1m" },
  { label: "3M", value: "3m" },
  { label: "6M", value: "6m" },
  { label: "YTD", value: "ytd" },
  { label: "1Y", value: "1y" },
  { label: "2Y", value: "2y" },
  { label: "5Y", value: "5y" },
  { label: "10Y", value: "10y" },
  { label: "ALL", value: "all" },
  { label: "Custom", value: "custom" },
];

const rangeDays: Partial<Record<ChartRange, number>> = {
  "1d": 1,
  "1w": 7,
  "1m": 30,
  "3m": 90,
  "6m": 180,
  "1y": 365,
  "2y": 730,
  "5y": 1825,
  "10y": 3650,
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

function formatChartDate(time: number) {
  return new Date(time * 1000).toLocaleString("en-US", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    timeZoneName: "short",
    year: "numeric",
  });
}

function formatTickLabel(time: number, range: ChartRange) {
  const date = new Date(time * 1000);

  if (range === "1d") {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  if (range === "1w") {
    return date.toLocaleDateString("en-US", {
      weekday: "short",
    });
  }

  if (["1y", "2y", "5y", "10y", "all"].includes(range)) {
    return date.toLocaleDateString("en-US", {
      year: "numeric",
    });
  }

  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
  });
}

function filterCandles({
  candles,
  customFrom,
  customTo,
  range,
}: {
  candles: CandlePoint[];
  customFrom: string;
  customTo: string;
  range: ChartRange;
}) {
  if (!candles.length || range === "all") {
    return candles;
  }

  if (range === "ytd") {
    const yearStart = new Date(new Date().getFullYear(), 0, 1).getTime() / 1000;
    return candles.filter((point) => point.time >= yearStart);
  }

  if (range === "custom") {
    const fromTime = new Date(`${customFrom}T00:00:00`).getTime() / 1000;
    const toTime = new Date(`${customTo}T23:59:59`).getTime() / 1000;

    if (!Number.isFinite(fromTime) || !Number.isFinite(toTime) || toTime <= fromTime) {
      return candles;
    }

    return candles.filter(
      (point) => point.time >= fromTime && point.time <= toTime
    );
  }

  const days = rangeDays[range] ?? 180;
  const cutoff = Math.floor(Date.now() / 1000) - days * 24 * 60 * 60;

  return candles.filter((point) => point.time >= cutoff);
}

function getTickIndexes(pointCount: number, range: ChartRange) {
  if (pointCount <= 1) {
    return [0];
  }

  const tickCount =
    range === "1d" || range === "1w"
      ? 5
      : range === "all" || range === "10y" || range === "5y"
        ? 6
        : 4;
  const lastIndex = pointCount - 1;

  return Array.from({ length: tickCount }, (_, index) =>
    Math.round((index / (tickCount - 1)) * lastIndex)
  ).filter((index, position, indexes) => indexes.indexOf(index) === position);
}

function getChartModel(points: CandlePoint[], range: ChartRange) {
  if (!points.length) {
    return {
      coordinates: [] as ChartPoint[],
      fillPath: "",
      linePath: "",
      xTicks: [] as { label: string; x: number }[],
      yTicks: [] as { label: string; y: number }[],
    };
  }

  const width = 720;
  const height = 260;
  const left = 46;
  const right = 62;
  const top = 18;
  const bottom = 42;
  const values = points.map((point) => point.close);
  const lowValues = points.map((point) => point.low || point.close);
  const highValues = points.map((point) => point.high || point.close);
  const rawMin = Math.min(...lowValues, ...values);
  const rawMax = Math.max(...highValues, ...values);
  const rawSpread = Math.max(rawMax - rawMin, rawMax * 0.015, 1);
  const min = Math.max(0, rawMin - rawSpread * 0.12);
  const max = rawMax + rawSpread * 0.12;
  const spread = Math.max(max - min, 1);
  const usableWidth = width - left - right;
  const usableHeight = height - top - bottom;
  const coordinates = points.map((point, index) => {
    const x =
      points.length === 1
        ? left + usableWidth / 2
        : left + (index / (points.length - 1)) * usableWidth;
    const y = top + (1 - (point.close - min) / spread) * usableHeight;

    return { close: point.close, time: point.time, x, y };
  });
  const yValues = [max, min + spread * 0.66, min + spread * 0.33, min];
  const xIndexes = getTickIndexes(points.length, range);
  const baseY = height - bottom;
  const linePath = coordinates
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`
    )
    .join(" ");
  const fillPath = linePath
    ? `${linePath} L ${coordinates[coordinates.length - 1].x.toFixed(2)} ${baseY} L ${coordinates[0].x.toFixed(2)} ${baseY} Z`
    : "";

  return {
    coordinates,
    fillPath,
    linePath,
    xTicks: xIndexes.map((index) => ({
      label: formatTickLabel(points[index].time, range),
      x: coordinates[index].x,
    })),
    yTicks: yValues.map((value) => ({
      label: formatCurrency(value),
      y: top + (1 - (value - min) / spread) * usableHeight,
    })),
  };
}

function getTickAnchor(index: number, total: number) {
  if (index === 0) {
    return "start";
  }

  if (index === total - 1) {
    return "end";
  }

  return "middle";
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
  const [chartRange, setChartRange] = useState<ChartRange>("6m");
  const [customFrom, setCustomFrom] = useState(() => {
    const date = new Date();
    date.setMonth(date.getMonth() - 6);
    return date.toISOString().slice(0, 10);
  });
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [message, setMessage] = useState("");
  const [isChartLoading, setIsChartLoading] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState<ChartPoint | null>(null);
  const [isPending, startTransition] = useTransition();

  const holding = account.holdings.find(
    (item) => item.symbol?.toUpperCase() === selectedSymbol
  );
  const cashBalance = Number(account.portfolio?.cash_balance ?? 0);
  const portfolioBalance = Number(account.portfolio?.total_value ?? 0);
  const visibleCandles = useMemo(
    () =>
      filterCandles({
        candles: details?.candles ?? [],
        customFrom,
        customTo,
        range: chartRange,
      }),
    [chartRange, customFrom, customTo, details?.candles]
  );
  const chart = useMemo(
    () => getChartModel(visibleCandles, chartRange),
    [chartRange, visibleCandles]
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
      setIsChartLoading(true);
      setHoveredPoint(null);
      setDetails((current) =>
        current
          ? {
              ...current,
              candles: [],
            }
          : current
      );
      const params = new URLSearchParams({ range: chartRange });
      if (chartRange === "custom") {
        params.set("from", customFrom);
        params.set("to", customTo);
      }
      const response = await fetch(
        `/api/market/stocks/${selectedSymbol}?${params.toString()}`,
        { cache: "no-store" }
      );
      const data = (await response.json()) as StockDetails & ApiFailure;

      if (!ignore) {
        setIsChartLoading(false);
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
  }, [chartRange, customFrom, customTo, selectedSymbol]);

  function handleChartPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    if (!chart.coordinates.length) {
      setHoveredPoint(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const viewBoxX = ((event.clientX - rect.left) / rect.width) * 720;
    const nearest = chart.coordinates.reduce((best, point) =>
      Math.abs(point.x - viewBoxX) < Math.abs(best.x - viewBoxX) ? point : best
    );

    setHoveredPoint(nearest);
  }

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

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold">Price history</h3>
            <div className="flex max-w-full overflow-x-auto rounded-full bg-black/20 p-1 text-xs font-black">
              {chartRanges.map((range) => (
                <button
                  className={`shrink-0 rounded-full px-3 py-1.5 transition ${
                    chartRange === range.value
                      ? "bg-[#579EBF] text-black"
                      : "text-zinc-400 hover:text-white"
                  }`}
                  key={range.value}
                  onClick={() => {
                    setChartRange(range.value);
                  }}
                  type="button"
                >
                  {range.label}
                </button>
              ))}
            </div>
          </div>
          {chartRange === "custom" ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                From
                <input
                  className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm font-bold text-white outline-none transition focus:border-emerald-300"
                  onChange={(event) => setCustomFrom(event.target.value)}
                  type="date"
                  value={customFrom}
                />
              </label>
              <label className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                To
                <input
                  className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm font-bold text-white outline-none transition focus:border-emerald-300"
                  onChange={(event) => setCustomTo(event.target.value)}
                  type="date"
                  value={customTo}
                />
              </label>
            </div>
          ) : null}

          <div className="relative mt-4 h-[315px] overflow-hidden border-y border-white/10 bg-black/10">
            {isChartLoading ? (
              <div className="absolute z-10 p-4 text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                Loading range
              </div>
            ) : null}
            <svg
              aria-label={`${selectedSymbol} historical price chart`}
              className="h-full w-full"
              onPointerLeave={() => setHoveredPoint(null)}
              onPointerMove={handleChartPointerMove}
              preserveAspectRatio="none"
              role="img"
              key={`${selectedSymbol}-${chartRange}-${customFrom}-${customTo}-${visibleCandles.length}`}
              viewBox="0 0 720 260"
            >
              <defs>
                <linearGradient id="price-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" stopOpacity="0.34" />
                  <stop offset="70%" stopColor="#22c55e" stopOpacity="0.08" />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
                </linearGradient>
              </defs>
              {chart.yTicks.map((tick) => (
                <line
                  key={tick.label}
                  stroke="rgba(255,255,255,0.09)"
                  strokeWidth="1"
                  x1="46"
                  x2="658"
                  y1={tick.y}
                  y2={tick.y}
                />
              ))}
              {chart.xTicks.map((tick) => (
                <line
                  key={`grid-${tick.label}-${tick.x}`}
                  stroke="rgba(255,255,255,0.07)"
                  strokeWidth="1"
                  x1={tick.x}
                  x2={tick.x}
                  y1="18"
                  y2="218"
                />
              ))}
              <line
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1"
                x1="46"
                x2="658"
                y1="218"
                y2="218"
              />
              {chart.fillPath ? (
                <path d={chart.fillPath} fill="url(#price-fill)" />
              ) : null}
              {chart.yTicks.map((tick) => (
                <text
                  fill="rgba(255,255,255,0.55)"
                  fontSize="11"
                  fontWeight="700"
                  key={tick.label}
                  textAnchor="end"
                  x="710"
                  y={tick.y + 4}
                >
                  {tick.label}
                </text>
              ))}
              {chart.xTicks.map((tick, index) => (
                <text
                  fill="rgba(255,255,255,0.5)"
                  fontSize="11"
                  fontWeight="700"
                  key={`${tick.label}-${tick.x}`}
                  textAnchor={getTickAnchor(index, chart.xTicks.length)}
                  x={tick.x}
                  y="250"
                >
                  {tick.label}
                </text>
              ))}
              {chart.linePath ? (
                <path
                  d={chart.linePath}
                  fill="none"
                  stroke="#22c55e"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="3.5"
                />
              ) : null}
              {hoveredPoint ? (
                <>
                  <line
                    stroke="rgba(34,197,94,0.52)"
                    strokeWidth="1"
                    x1={hoveredPoint.x}
                    x2={hoveredPoint.x}
                    y1="18"
                    y2="218"
                  />
                  <circle
                    cx={hoveredPoint.x}
                    cy={hoveredPoint.y}
                    fill="#0B1426"
                    r="6"
                    stroke="#22c55e"
                    strokeWidth="3"
                  />
                  <text
                    fill="rgba(255,255,255,0.88)"
                    fontSize="12"
                    fontWeight="800"
                    textAnchor="middle"
                    x={Math.min(620, Math.max(92, hoveredPoint.x))}
                    y="34"
                  >
                    {formatChartDate(hoveredPoint.time)}
                  </text>
                  <text
                    fill="#22c55e"
                    fontSize="13"
                    fontWeight="900"
                    textAnchor="middle"
                    x={Math.min(620, Math.max(92, hoveredPoint.x))}
                    y="52"
                  >
                    {formatCurrency(hoveredPoint.close)}
                  </text>
                </>
              ) : null}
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
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Position</h2>
            {holding && !challengeSlug ? (
              <CashOutButton
                currentPrice={Number(holding.current_price ?? 0)}
                maxShares={Number(holding.quantity ?? 0)}
                onComplete={() => window.location.reload()}
                symbol={selectedSymbol}
                variant="muted"
              />
            ) : null}
          </div>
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
