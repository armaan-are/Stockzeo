import { readMarketCache } from "@/lib/market/cache";
import { readThroughStoredCandleRange } from "@/lib/market/candle-store";
import { getLatestRegularMarketTimestamp } from "@/lib/market/market-session";

const FINNHUB_BASE_URL = "https://finnhub.io/api/v1";
const YAHOO_CHART_BASE_URL = "https://query1.finance.yahoo.com/v8/finance/chart";
const FINNHUB_TIMEOUT_MS = 4500;
const QUOTE_TTL_MS = 15 * 1000;
const SEARCH_TTL_MS = 10 * 60 * 1000;
const PROFILE_TTL_MS = 24 * 60 * 60 * 1000;
const CANDLES_TTL_MS = 15 * 60 * 1000;
const NEWS_TTL_MS = 5 * 60 * 1000;

export type MarketQuote = {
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

export type MarketSearchResult = {
  description: string;
  displaySymbol: string;
  symbol: string;
  type: string;
};

export type CompanyProfile = {
  country?: string;
  currency?: string;
  exchange?: string;
  finnhubIndustry?: string;
  ipo?: string;
  logo?: string;
  marketCapitalization?: number;
  name?: string;
  shareOutstanding?: number;
  ticker?: string;
  weburl?: string;
};

export type CandlePoint = {
  close: number;
  high: number;
  low: number;
  open: number;
  time: number;
  volume: number;
};

export type MarketNewsItem = {
  category: string;
  datetime: number;
  headline: string;
  id: number;
  image: string;
  related: string;
  source: string;
  summary: string;
  url: string;
};

type FinnhubSearchResponse = {
  count?: number;
  result?: MarketSearchResult[];
};

type FinnhubCandleResponse = {
  c?: number[];
  h?: number[];
  l?: number[];
  o?: number[];
  s?: string;
  t?: number[];
  v?: number[];
};

type YahooChartResponse = {
  chart?: {
    error?: { code?: string; description?: string } | null;
    result?: Array<{
      indicators?: {
        quote?: Array<{
          close?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          open?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
      meta?: {
        chartPreviousClose?: number;
        currentTradingPeriod?: {
          regular?: {
            end?: number;
            start?: number;
          };
        };
        currency?: string;
        exchangeName?: string;
        instrumentType?: string;
        previousClose?: number;
        regularMarketPrice?: number;
        regularMarketTime?: number;
        symbol?: string;
      };
      timestamp?: number[];
    }>;
  };
};

function getFinnhubKey() {
  return process.env.FINNHUB_API_KEY || process.env.NEXT_PUBLIC_FINNHUB_API_KEY;
}

function getTicker(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, "");
}

function getDateDaysAgo(daysAgo: number) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

async function finnhubRequest<T>(
  pathname: string,
  params: Record<string, string | number>
) {
  const token = getFinnhubKey();

  if (!token) {
    throw new Error("Missing FINNHUB_API_KEY.");
  }

  const url = new URL(`${FINNHUB_BASE_URL}${pathname}`);
  Object.entries({ ...params, token }).forEach(([key, value]) => {
    url.searchParams.set(key, String(value));
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FINNHUB_TIMEOUT_MS);

  let response: Response;

  try {
    response = await fetch(url, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Finnhub ${pathname} request timed out.`);
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new Error(
      `Finnhub ${pathname} request failed with ${response.status}.`
    );
  }

  return (await response.json()) as T;
}

async function yahooChartRequest<T>(
  symbol: string,
  params: Record<string, string | number>
) {
  const url = new URL(`${YAHOO_CHART_BASE_URL}/${symbol}`);
  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, String(value));
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FINNHUB_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Yahoo chart request failed with ${response.status}.`);
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Yahoo chart request timed out.");
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function searchStocks(query: string) {
  const q = query.trim();

  if (q.length < 1) {
    return [];
  }

  const data = await readMarketCache({
    key: `finnhub:search:${q.toLowerCase()}`,
    load: () => finnhubRequest<FinnhubSearchResponse>("/search", { q }),
    staleMs: SEARCH_TTL_MS * 3,
    ttlMs: SEARCH_TTL_MS,
  });

  return (data.result ?? [])
    .filter((item) => item.symbol && item.description)
    .slice(0, 12);
}

export async function getStockQuote(
  symbol: string,
  options: { refreshMs?: number } = {}
): Promise<MarketQuote> {
  const refreshMs = options.refreshMs ?? QUOTE_TTL_MS;
  const yahooQuote = await getYahooQuote(symbol, refreshMs).catch(() => null);

  if (yahooQuote) {
    return yahooQuote;
  }

  return getFinnhubQuote(symbol, refreshMs);
}

async function getFinnhubQuote(symbol: string, refreshMs: number): Promise<MarketQuote> {
  const ticker = getTicker(symbol);
  const data = await readMarketCache({
    key: `finnhub:quote:${ticker}:${refreshMs}`,
    load: () =>
      finnhubRequest<Record<string, number>>("/quote", {
        symbol: ticker,
      }),
    staleMs: 2 * 60 * 1000,
    ttlMs: refreshMs,
  });
  const currentPrice = Number(data.c ?? 0);

  if (!ticker || currentPrice <= 0) {
    throw new Error("Finnhub did not return a valid market price.");
  }

  return {
    change: Number(data.d ?? 0),
    changePercent: Number(data.dp ?? 0),
    currentPrice,
    high: Number(data.h ?? 0),
    low: Number(data.l ?? 0),
    open: Number(data.o ?? 0),
    previousClose: Number(data.pc ?? 0),
    symbol: ticker,
    timestamp: Number(data.t ?? 0),
  };
}

async function getYahooQuote(symbol: string, refreshMs: number): Promise<MarketQuote> {
  const ticker = getTicker(symbol);
  const data = await readMarketCache({
    key: `yahoo:quote:${ticker}:${refreshMs}`,
    load: () =>
      yahooChartRequest<YahooChartResponse>(ticker, {
        includePrePost: "false",
        interval: "1d",
        range: "5d",
      }),
    staleMs: 2 * 60 * 1000,
    ttlMs: refreshMs,
  });
  const result = data.chart?.result?.[0];
  const meta = result?.meta;
  const quote = result?.indicators?.quote?.[0];
  const latestIndex = getLatestValidCloseIndex(quote?.close ?? []);
  const currentPrice = Number(
    meta?.regularMarketPrice ?? quote?.close?.[latestIndex] ?? 0
  );
  const previousClose = Number(
    meta?.chartPreviousClose ??
      meta?.previousClose ??
      (latestIndex > 0 ? quote?.close?.[latestIndex - 1] : 0) ??
      0
  );
  const timestamp = Number(
    meta?.regularMarketTime ?? result?.timestamp?.[latestIndex] ?? Math.floor(Date.now() / 1000)
  );
  const open = Number(quote?.open?.[latestIndex] ?? currentPrice);
  const high = Number(quote?.high?.[latestIndex] ?? currentPrice);
  const low = Number(quote?.low?.[latestIndex] ?? currentPrice);

  if (!ticker || !Number.isFinite(currentPrice) || currentPrice <= 0) {
    throw new Error("Yahoo did not return a valid market price.");
  }

  const change = previousClose > 0 ? currentPrice - previousClose : 0;
  const changePercent = previousClose > 0 ? (change / previousClose) * 100 : 0;

  return {
    change,
    changePercent,
    currentPrice,
    high: Number.isFinite(high) && high > 0 ? high : currentPrice,
    low: Number.isFinite(low) && low > 0 ? low : currentPrice,
    open: Number.isFinite(open) && open > 0 ? open : currentPrice,
    previousClose: previousClose > 0 ? previousClose : currentPrice,
    symbol: ticker,
    timestamp,
  };
}

function getLatestValidCloseIndex(values: Array<number | null>) {
  for (let index = values.length - 1; index >= 0; index -= 1) {
    const value = Number(values[index] ?? 0);

    if (Number.isFinite(value) && value > 0) {
      return index;
    }
  }

  return 0;
}

export async function getCompanyProfile(symbol: string) {
  const ticker = getTicker(symbol);

  return readMarketCache({
    key: `finnhub:profile:${ticker}`,
    load: () =>
      finnhubRequest<CompanyProfile>("/stock/profile2", {
        symbol: ticker,
      }),
    staleMs: PROFILE_TTL_MS * 7,
    ttlMs: PROFILE_TTL_MS,
  });
}

export async function getCandles(
  symbol: string,
  days = 90,
  options: { to?: number; trailingHours?: number } = {}
) {
  const ticker = getTicker(symbol);
  const to = options.to ?? Math.floor(Date.now() / 1000);
  const trailingHours = options.trailingHours ?? days * 24;
  const from = to - trailingHours * 60 * 60;
  const interval = getYahooInterval(days);
  const cacheScope = options.to
    ? `${trailingHours}h:${Math.floor(to / getCandleBucketSeconds(interval))}`
    : `${trailingHours}h:latest`;
  const ttlMs = interval === "1m" ? 5 * 60 * 1000 : CANDLES_TTL_MS;
  const useStoredCandles = !options.to && isStoredCandleInterval(interval);
  const providerTo = useStoredCandles
    ? getLatestRegularMarketTimestamp(to)
    : to;

  if (providerTo <= from) {
    return [];
  }

  const storedCandles =
    useStoredCandles
      ? await readThroughStoredCandleRange({
          fetchMissing: ({ from: missingFrom, to: missingTo }) =>
            fetchProviderCandles({
              cacheScope: `stored:${missingFrom}:${missingTo}`,
              from: missingFrom,
              interval,
              symbol: ticker,
              to: missingTo,
              ttlMs,
            }),
          from,
          interval,
          symbol: ticker,
          to: providerTo,
        })
      : null;

  if (storedCandles) {
    return storedCandles;
  }

  return fetchProviderCandles({
    cacheScope,
    from,
    interval,
    symbol: ticker,
    to: providerTo,
    ttlMs,
  });
}

async function fetchProviderCandles({
  cacheScope,
  from,
  interval,
  symbol,
  to,
  ttlMs,
}: {
  cacheScope: string;
  from: number;
  interval: "1m" | "5m" | "15m" | "1h" | "1d" | "1wk" | "1mo";
  symbol: string;
  to: number;
  ttlMs: number;
}) {
  const yahooCandles = await getYahooCandles(
    symbol,
    from,
    to,
    interval,
    cacheScope
  ).catch(() => []);

  if (yahooCandles.length) {
    return yahooCandles;
  }

  const resolution = interval === "1m" ? "1" : interval === "1h" ? "60" : "D";
  const data = await readMarketCache({
    key: `finnhub:candles:${symbol}:${resolution}:${cacheScope}`,
    load: () =>
      finnhubRequest<FinnhubCandleResponse>("/stock/candle", {
        from,
        resolution,
        symbol,
        to,
      }),
    staleMs: 24 * 60 * 60 * 1000,
    ttlMs,
  });

  if (data.s !== "ok" || !data.c?.length || !data.t?.length) {
    return [];
  }

  return data.t.map((time, index) => ({
    close: Number(data.c?.[index] ?? 0),
    high: Number(data.h?.[index] ?? 0),
    low: Number(data.l?.[index] ?? 0),
    open: Number(data.o?.[index] ?? 0),
    time,
    volume: Number(data.v?.[index] ?? 0),
  }));
}

async function getYahooCandles(
  ticker: string,
  from: number,
  to: number,
  interval: "1m" | "5m" | "15m" | "1h" | "1d" | "1wk" | "1mo",
  cacheScope: string
) {
  const ttlMs = interval === "1m" ? 5 * 60 * 1000 : CANDLES_TTL_MS;
  const data = await readMarketCache({
    key: `yahoo:candles:${ticker}:${interval}:${cacheScope}`,
    load: () =>
      yahooChartRequest<YahooChartResponse>(ticker, {
        events: "history",
        includeAdjustedClose: "true",
        interval,
        period1: from,
        period2: to,
      }),
    staleMs: 24 * 60 * 60 * 1000,
    ttlMs,
  });
  const result = data.chart?.result?.[0];
  const quote = result?.indicators?.quote?.[0];

  if (data.chart?.error) {
    throw new Error(
      data.chart.error.description || data.chart.error.code || "Yahoo chart failed."
    );
  }

  if (!result?.timestamp?.length || !quote?.close?.length) {
    return [];
  }

  return result.timestamp
    .map((time, index) => {
      const close = Number(quote.close?.[index] ?? 0);
      const open = Number(quote.open?.[index] ?? close);
      const high = Number(quote.high?.[index] ?? close);
      const low = Number(quote.low?.[index] ?? close);

      if (!Number.isFinite(close) || close <= 0) {
        return null;
      }

      return {
        close,
        high: Number.isFinite(high) && high > 0 ? high : close,
        low: Number.isFinite(low) && low > 0 ? low : close,
        open: Number.isFinite(open) && open > 0 ? open : close,
        time,
        volume: Number(quote.volume?.[index] ?? 0),
      };
    })
    .filter((point): point is CandlePoint => point !== null);
}

function getYahooInterval(
  days: number
): "1m" | "5m" | "15m" | "1h" | "1d" | "1wk" | "1mo" {
  if (days <= 1) {
    return "1m";
  }

  if (days <= 7) {
    return "1h";
  }

  if (days <= 365) {
    return "1d";
  }

  if (days <= 3650) {
    return "1wk";
  }

  return "1mo";
}

function getCandleBucketSeconds(
  interval: "1m" | "5m" | "15m" | "1h" | "1d" | "1wk" | "1mo"
) {
  return interval === "1m" ? 5 * 60 : 60 * 60;
}

function isStoredCandleInterval(
  interval: "1m" | "5m" | "15m" | "1h" | "1d" | "1wk" | "1mo"
): interval is "1m" | "1h" | "1d" {
  return interval === "1m" || interval === "1h" || interval === "1d";
}

export async function getCompanyNews(symbol: string) {
  const ticker = getTicker(symbol);
  const to = new Date().toISOString().slice(0, 10);

  return readMarketCache({
    key: `finnhub:company-news:${ticker}:${to}`,
    load: () =>
      finnhubRequest<MarketNewsItem[]>("/company-news", {
        from: getDateDaysAgo(14),
        symbol: ticker,
        to,
      }),
    staleMs: 60 * 60 * 1000,
    ttlMs: NEWS_TTL_MS,
  }).then((items) => items.slice(0, 6));
}

export async function getMarketNews(category = "general") {
  return readMarketCache({
    key: `finnhub:market-news:${category}`,
    load: () =>
      finnhubRequest<MarketNewsItem[]>("/news", {
        category,
      }),
    staleMs: 60 * 60 * 1000,
    ttlMs: NEWS_TTL_MS,
  }).then((items) => items.slice(0, 8));
}
