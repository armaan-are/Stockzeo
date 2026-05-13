import { readMarketCache } from "@/lib/market/cache";

const FINNHUB_BASE_URL = "https://finnhub.io/api/v1";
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

export async function getStockQuote(symbol: string): Promise<MarketQuote> {
  const ticker = getTicker(symbol);
  const data = await readMarketCache({
    key: `finnhub:quote:${ticker}`,
    load: () =>
      finnhubRequest<Record<string, number>>("/quote", {
        symbol: ticker,
      }),
    staleMs: 2 * 60 * 1000,
    ttlMs: QUOTE_TTL_MS,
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
  options: { to?: number } = {}
) {
  const ticker = getTicker(symbol);
  const to = options.to ?? Math.floor(Date.now() / 1000);
  const from = to - days * 24 * 60 * 60;
  const resolution = days <= 1 ? "15" : days <= 7 ? "60" : "D";
  const cacheBucket = Math.floor(to / (15 * 60));
  const data = await readMarketCache({
    key: `finnhub:candles:${ticker}:${days}:${resolution}:${cacheBucket}`,
    load: () =>
      finnhubRequest<FinnhubCandleResponse>("/stock/candle", {
        from,
        resolution,
        symbol: ticker,
        to,
      }),
    staleMs: 24 * 60 * 60 * 1000,
    ttlMs: CANDLES_TTL_MS,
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
