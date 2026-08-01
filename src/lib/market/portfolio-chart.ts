import { getCandles, type CandlePoint } from "./finnhub";

export type PortfolioChartRange =
  | "1d"
  | "5d"
  | "1w"
  | "1m"
  | "3m"
  | "1y"
  | "all"
  | "custom";

export type PortfolioChartHolding = {
  quantity: number | string | null;
  symbol: string | null;
};

export type PortfolioChartTrade = {
  created_at?: string | null;
  quantity: number | string | null;
  side: string | null;
  symbol: string | null;
};

export type PortfolioChartPoint = {
  timestamp: number;
  total_value: number;
};

function getMarketHistoryDays(range: PortfolioChartRange) {
  if (range === "1d") return 1;
  if (range === "5d") return 5;
  if (range === "1w") return 7;
  if (range === "1m") return 30;
  if (range === "3m") return 90;
  if (range === "1y") return 365;
  return null;
}

function getRequestedMarketHours(range: PortfolioChartRange) {
  const days = getMarketHistoryDays(range);
  return days === null ? null : days * 24;
}

function getCandleInterval(range: PortfolioChartRange) {
  if (["1d", "5d", "1w"].includes(range)) return "1h" as const;
  return ["1m", "3m", "1y"].includes(range) ? ("1d" as const) : undefined;
}

function getCandleWeightHours(range: PortfolioChartRange) {
  return getCandleInterval(range) === "1h" ? 1 : 6.5;
}

function getMarketFetchDays(
  nowTimestamp: number,
  range: PortfolioChartRange,
  trades: PortfolioChartTrade[],
) {
  const requestedHours = getRequestedMarketHours(range);

  if (requestedHours !== null) {
    return Math.ceil((requestedHours / 6.5) * (7 / 5)) + 14;
  }

  const earliestTradeTimestamp = trades.reduce((earliest, trade) => {
    const timestamp = trade.created_at ? new Date(trade.created_at).getTime() : NaN;
    return Number.isFinite(timestamp) ? Math.min(earliest, timestamp) : earliest;
  }, nowTimestamp);

  return Math.max(
    1,
    Math.ceil((nowTimestamp - earliestTradeTimestamp) / (24 * 60 * 60 * 1000)) + 7,
  );
}

function normalizeSymbol(symbol: string | null | undefined) {
  return symbol?.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, "") ?? "";
}

function getQuantityAtTimestamp({
  currentQuantity,
  symbol,
  timestamp,
  trades,
}: {
  currentQuantity: number;
  symbol: string;
  timestamp: number;
  trades: PortfolioChartTrade[];
}) {
  return Math.max(
    0,
    trades.reduce((quantity, trade) => {
      const tradeTime = trade.created_at ? new Date(trade.created_at).getTime() : 0;

      if (normalizeSymbol(trade.symbol) !== symbol || !tradeTime || tradeTime <= timestamp) {
        return quantity;
      }

      const tradedQuantity = Number(trade.quantity ?? 0);
      return trade.side === "buy"
        ? quantity - tradedQuantity
        : trade.side === "sell"
          ? quantity + tradedQuantity
          : quantity;
    }, currentQuantity),
  );
}

function findPriceAtTimestamp(candles: CandlePoint[], timestamp: number) {
  for (let index = candles.length - 1; index >= 0; index -= 1) {
    if (candles[index].time * 1000 <= timestamp) return candles[index].close;
  }

  return null;
}

export async function buildPortfolioMarketChartPoints({
  fromTimestamp,
  holdings,
  nowTimestamp,
  range,
  toTimestamp,
  trades,
}: {
  fromTimestamp?: number;
  holdings: PortfolioChartHolding[];
  nowTimestamp: number;
  range: PortfolioChartRange;
  toTimestamp?: number;
  trades: PortfolioChartTrade[];
}): Promise<PortfolioChartPoint[]> {
  const chartEndTimestamp = range === "custom" && toTimestamp
    ? Math.min(toTimestamp, nowTimestamp)
    : nowTimestamp;
  const customDays = range === "custom" && fromTimestamp
    ? Math.max(1, Math.ceil((chartEndTimestamp - fromTimestamp) / (24 * 60 * 60 * 1000)) + 7)
    : null;
  const fetchDays = customDays ?? getMarketFetchDays(chartEndTimestamp, range, trades);
  const fetchStartTimestamp = range === "custom" && fromTimestamp
    ? fromTimestamp
    : chartEndTimestamp - fetchDays * 24 * 60 * 60 * 1000;
  const holdingsBySymbol = new Map(
    holdings.flatMap((holding) => {
      const symbol = normalizeSymbol(holding.symbol);
      return symbol ? [[symbol, holding] as const] : [];
    }),
  );
  const symbols = Array.from(
    new Set([
      ...holdingsBySymbol.keys(),
      ...trades
        .filter((trade) => {
          const timestamp = trade.created_at ? new Date(trade.created_at).getTime() : NaN;
          return Number.isFinite(timestamp) && timestamp >= fetchStartTimestamp;
        })
        .map((trade) => normalizeSymbol(trade.symbol))
        .filter(Boolean),
    ]),
  );

  if (!symbols.length) return [];

  const candleResults = await Promise.allSettled(
    symbols.map(async (symbol) => [
      symbol,
      await getCandles(symbol, fetchDays, {
        interval: getCandleInterval(range),
        trailingHours: fetchDays * 24,
      }),
    ] as const),
  );
  const candlesBySymbol = new Map(
    candleResults.flatMap((result) =>
      result.status === "fulfilled" && result.value[1].length ? [result.value] : [],
    ),
  );
  const timestamps = Array.from(
    new Set(
      Array.from(candlesBySymbol.values()).flatMap((candles) =>
        candles
          .filter((candle) =>
            candle.time * 1000 >= fetchStartTimestamp &&
            candle.time * 1000 <= chartEndTimestamp
          )
          .map((candle) => candle.time * 1000),
      ),
    ),
  ).sort((left, right) => left - right);

  const chartPoints = timestamps.flatMap((timestamp) => {
    let totalValue = 0;
    let ownsSecurity = false;

    for (const symbol of symbols) {
      const holding = holdingsBySymbol.get(symbol);
      const quantity = getQuantityAtTimestamp({
        currentQuantity: Number(holding?.quantity ?? 0),
        symbol,
        timestamp,
        trades,
      });

      if (!quantity) continue;

      ownsSecurity = true;
      const price = findPriceAtTimestamp(candlesBySymbol.get(symbol) ?? [], timestamp);
      if (price === null) return [];
      totalValue += quantity * price;
    }

    return ownsSecurity
      ? [{ timestamp, total_value: Number(totalValue.toFixed(2)) }]
      : [];
  });
  const requestedHours = getRequestedMarketHours(range);

  if (requestedHours === null) return chartPoints;

  const pointCount = Math.ceil(requestedHours / getCandleWeightHours(range));
  return chartPoints.slice(-pointCount);
}
