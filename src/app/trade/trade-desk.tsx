"use client";

import type {
  AccountHolding,
  AccountPortfolio,
  AccountTrade,
} from "@/lib/trading/account";
import CashOutButton from "@/components/cash-out-button";
import { trackProductEvent } from "@/lib/analytics/events";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { guestPortfolioToAccountSnapshot } from "@/lib/guest/account";
import {
  loadGuestPortfolio,
  saveGuestPortfolio,
  subscribeToGuestPortfolio,
  withGuestPortfolioWriteLock,
} from "@/lib/guest/storage";
import type { GuestPortfolioState } from "@/lib/guest/portfolio";
import Link from "next/link";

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

type TradeExecution = {
  clientOrderId?: string;
  id?: number;
  price: number;
  quantity: number;
  replayed?: boolean;
  side: "buy" | "sell";
  symbol: string;
  totalAmount: number;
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
  guestMode = false,
  initialAccount,
  initialSymbol,
}: {
  challengeSlug?: string;
  guestMode?: boolean;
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
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [executionReceipt, setExecutionReceipt] = useState<TradeExecution | null>(null);
  const [quoteCheckedAt, setQuoteCheckedAt] = useState(0);
  const [isChartLoading, setIsChartLoading] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState<ChartPoint | null>(null);
  const [isPending, startTransition] = useTransition();
  const clientOrderIdRef = useRef(crypto.randomUUID());

  useEffect(() => {
    if (!guestMode) return;
    let active = true;

    async function refreshGuestAccount() {
      try {
        const stored = await loadGuestPortfolio();
        if (active) setAccount(guestPortfolioToAccountSnapshot(stored.state));
      } catch {
        if (active) {
          setMessage(
            "Persistent browser storage is unavailable, so guest trades cannot be saved on this device."
          );
        }
      }
    }

    refreshGuestAccount();
    const unsubscribe = subscribeToGuestPortfolio(refreshGuestAccount);

    return () => {
      active = false;
      unsubscribe();
    };
  }, [guestMode]);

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
  const customRangeInvalid = chartRange === "custom" && (
    !customFrom ||
    !customTo ||
    new Date(`${customTo}T23:59:59`).getTime() <=
      new Date(`${customFrom}T00:00:00`).getTime()
  );
  const quoteAgeSeconds = details?.quote.timestamp
    ? Math.max(0, quoteCheckedAt - details.quote.timestamp)
    : null;
  const chartSummary = visibleCandles.length
    ? `${selectedSymbol} ${chartRange} range. First ${formatCurrency(visibleCandles[0].close)} on ${formatChartDate(visibleCandles[0].time)}. Last ${formatCurrency(visibleCandles.at(-1)?.close ?? 0)} on ${formatChartDate(visibleCandles.at(-1)?.time ?? 0)}.`
    : `${selectedSymbol} price history is unavailable for this range.`;

  useEffect(() => {
    let ignore = false;

    async function loadDetails() {
      if (customRangeInvalid) {
        setLoadError("Choose an end date after the start date.");
        return;
      }

      setLoadError("");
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
      try {
        const response = await fetch(
          `/api/market/stocks/${selectedSymbol}?${params.toString()}`,
          { cache: "no-store" }
        );
        const data = (await response.json()) as StockDetails & ApiFailure;

        if (!ignore) {
          setIsChartLoading(false);
          if (!response.ok) {
            setLoadError(data.error ?? "Market data is temporarily unavailable.");
            setDetails(null);
          } else {
            setDetails(data);
            setQuoteCheckedAt(Math.floor(Date.now() / 1000));
          }
        }
      } catch {
        if (!ignore) {
          setIsChartLoading(false);
          setLoadError("Market data could not be reached. Check your connection and try again.");
          setDetails(null);
        }
      }
    }

    loadDetails();

    return () => {
      ignore = true;
    };
  }, [chartRange, customFrom, customRangeInvalid, customTo, reloadKey, selectedSymbol]);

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
      setExecutionReceipt(null);

      try {
        const completeTrade = async () => {
          const guestPortfolio = guestMode ? await loadGuestPortfolio() : null;
          const response = await fetch(
            guestMode
              ? "/api/guest/trade"
              : challengeSlug
                ? `/api/challenges/${challengeSlug}/trade`
                : "/api/trade",
            {
              body: JSON.stringify({
                clientOrderId: clientOrderIdRef.current,
                dollarAmount: dollarAmountNumber,
                guestId: guestPortfolio?.state.guestId,
                orderMode,
                quantity: quantityNumber,
                side,
                signedState: guestPortfolio?.signedState,
                symbol: selectedSymbol,
              }),
              headers: { "Content-Type": "application/json" },
              method: "POST",
            }
          );
          const data = (await response.json()) as {
            account?: AccountSnapshot;
            error?: string;
            execution?: TradeExecution;
            signedState?: string;
            state?: GuestPortfolioState;
            snapshot?: {
              account: ChallengePortfolioResponse;
              holdings: AccountSnapshot["holdings"];
              trades: AccountSnapshot["trades"];
            };
          };
          const updatedAccount = data.state
            ? guestPortfolioToAccountSnapshot(data.state)
            : data.account ??
              (data.snapshot
                ? {
                    holdings: data.snapshot.holdings,
                    portfolio: normalizeChallengePortfolio(data.snapshot.account),
                    trades: data.snapshot.trades,
                  }
                : null);

          if (!response.ok || !updatedAccount || !data.execution) {
            setMessage(data.error ?? "The simulated order could not be completed. Try again.");
            trackProductEvent("trade_failed", { challenge: Boolean(challengeSlug), side });
            return;
          }

          if (guestMode && data.state && data.signedState) {
            await saveGuestPortfolio({
              signedState: data.signedState,
              state: data.state,
            });
          }

          setAccount(updatedAccount);
          setExecutionReceipt(data.execution);
          setMessage(data.execution.replayed ? "This order was already processed; showing its receipt." : "Simulated order completed.");
          clientOrderIdRef.current = crypto.randomUUID();
          trackProductEvent("trade_completed", {
            challenge: Boolean(challengeSlug),
            guest: guestMode,
            orderMode,
            replayed: Boolean(data.execution.replayed),
            side,
          });
        };

        if (guestMode) await withGuestPortfolioWriteLock(completeTrade);
        else await completeTrade();
      } catch {
        setMessage("The order status could not be confirmed. Retry safely to retrieve the same order receipt.");
        trackProductEvent("trade_failed", { challenge: Boolean(challengeSlug), side });
      }
    });
  }

  function moveChartSelection(direction: -1 | 1) {
    if (!chart.coordinates.length) return;
    const currentIndex = hoveredPoint
      ? chart.coordinates.findIndex((point) => point.time === hoveredPoint.time)
      : direction > 0 ? -1 : chart.coordinates.length;
    const nextIndex = Math.min(
      chart.coordinates.length - 1,
      Math.max(0, currentIndex + direction)
    );
    setHoveredPoint(chart.coordinates[nextIndex]);
  }

  return (
    <div className="mt-8 grid min-w-0 gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="min-w-0 space-y-6">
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
                      ? "text-[#22c55e]"
                      : "text-red-300"
                  }`}
                >
                  {formatCurrency(details.quote.change)}{" "}
                  {formatPercent(details.quote.changePercent)}
                </p>
              ) : null}
              {details?.quote.timestamp ? (
                <p className={`mt-2 text-xs font-semibold ${quoteAgeSeconds !== null && quoteAgeSeconds > 120 ? "text-amber-300" : "text-zinc-500"}`}>
                  Quote updated {new Date(details.quote.timestamp * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                  {quoteAgeSeconds !== null && quoteAgeSeconds > 120 ? " · Delayed quote" : ""}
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
                  className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm font-bold text-white outline-none transition focus:border-[#22c55e]"
                  onChange={(event) => setCustomFrom(event.target.value)}
                  type="date"
                  value={customFrom}
                />
              </label>
              <label className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                To
                <input
                  className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm font-bold text-white outline-none transition focus:border-[#22c55e]"
                  onChange={(event) => setCustomTo(event.target.value)}
                  type="date"
                  value={customTo}
                />
              </label>
            </div>
          ) : null}

          {loadError ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/20 bg-amber-300/10 p-4 text-sm font-bold text-amber-100" role="alert">
              <span>{loadError}</span>
              {!customRangeInvalid ? (
                <button className="rounded-lg border border-amber-100/25 px-3 py-2 hover:bg-white/10" onClick={() => setReloadKey((value) => value + 1)} type="button">
                  Retry
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="relative mt-4 h-[315px] overflow-hidden border-y border-white/10 bg-black/10">
            {isChartLoading ? (
              <div className="absolute z-10 p-4 text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                Loading range
              </div>
            ) : null}
            <svg
              aria-describedby="stock-price-chart-summary"
              aria-label={`${selectedSymbol} historical price chart`}
              className="h-full w-full"
              onBlur={() => setHoveredPoint(null)}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                  event.preventDefault();
                  moveChartSelection(event.key === "ArrowLeft" ? -1 : 1);
                }
              }}
              onPointerLeave={() => setHoveredPoint(null)}
              onPointerMove={handleChartPointerMove}
              preserveAspectRatio="none"
              role="img"
              tabIndex={0}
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
          <p className="sr-only" id="stock-price-chart-summary">
            {chartSummary} Focus the chart and use the left and right arrow keys to inspect points.
          </p>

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
                  <p className="mt-3 text-xs font-bold text-[#22c55e]">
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

      <aside className="min-w-0 self-start divide-y divide-white/10 rounded-2xl bg-[#191D2D] p-5 [&>section]:py-6 [&>section:first-child]:pt-0 [&>section:last-child]:pb-0">
        {guestMode ? (
          <section>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-[#22c55e]">
              Browser-local guest
            </p>
            <p className="mt-2 text-sm font-semibold leading-6 text-zinc-500">
              This simulated portfolio is saved only on this device.
            </p>
            <Link
              className="mt-3 inline-flex text-sm font-black text-[#22c55e] hover:opacity-80"
              href={`/login?mode=signup&next=${encodeURIComponent(`/trade/${selectedSymbol}`)}`}
            >
              Create account to keep it
            </Link>
          </section>
        ) : null}
        <section>
          <h2 className="text-lg font-bold">Order ticket</h2>
          <div className="mt-5 grid grid-cols-2 rounded-full bg-black/20 p-1 text-sm font-bold">
            {(["buy", "sell"] as const).map((option) => (
              <button
                className={`rounded-full px-4 py-2 transition ${
                  side === option
                    ? option === "buy"
                      ? "bg-[#22c55e] text-black"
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
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-lg font-bold outline-none transition focus:border-[#22c55e]"
              min="0"
              onChange={(event) => setDollarAmount(event.target.value)}
              step="0.01"
              type="number"
              value={dollarAmount}
            />
          ) : (
            <input
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-lg font-bold outline-none transition focus:border-[#22c55e]"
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
            className="mt-6 w-full rounded-xl bg-[#22c55e] px-4 py-3 text-sm font-black text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isPending || !details}
            onClick={runTrade}
            type="button"
          >
            {isPending ? "Working..." : `${side === "buy" ? "Buy" : "Sell"} ${selectedSymbol}`}
          </button>
          {message ? (
            <p aria-live="polite" className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3 text-sm font-bold text-zinc-200">
              {message}
            </p>
          ) : null}
          {executionReceipt ? (
            <dl className="mt-4 space-y-2 rounded-xl border border-[#22c55e]/25 bg-[#22c55e]/10 p-4 text-sm font-bold" aria-label="Order receipt">
              <Row label="Status" value={executionReceipt.replayed ? "Previously completed" : "Completed"} />
              <Row label="Action" value={executionReceipt.side === "buy" ? "Bought" : "Sold"} />
              <Row label="Executed shares" value={executionReceipt.quantity.toFixed(6)} />
              <Row label="Execution price" value={formatCurrency(executionReceipt.price)} />
              <Row label="Executed total" value={formatCurrency(executionReceipt.totalAmount)} />
              {executionReceipt.id ? <Row label="Receipt" value={`#${executionReceipt.id}`} /> : null}
            </dl>
          ) : null}
        </section>

        <section>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Position</h2>
            {holding && !challengeSlug && !guestMode ? (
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
    net_contributions: portfolio.net_contributions ?? 0,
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
        } ${tone === "up" ? "text-[#22c55e]" : tone === "down" ? "text-red-300" : "text-white"}`}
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
