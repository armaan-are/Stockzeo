const FINNHUB_BASE_URL = "https://finnhub.io/api/v1";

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

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 30 },
  });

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

  const data = await finnhubRequest<FinnhubSearchResponse>("/search", { q });

  return (data.result ?? [])
    .filter((item) => item.symbol && item.description)
    .slice(0, 12);
}

export async function getStockQuote(symbol: string): Promise<MarketQuote> {
  const ticker = getTicker(symbol);
  const data = await finnhubRequest<Record<string, number>>("/quote", {
    symbol: ticker,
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
  return finnhubRequest<CompanyProfile>("/stock/profile2", {
    symbol: getTicker(symbol),
  });
}

export async function getCandles(symbol: string, days = 90) {
  const to = Math.floor(Date.now() / 1000);
  const from = to - days * 24 * 60 * 60;
  const data = await finnhubRequest<FinnhubCandleResponse>("/stock/candle", {
    from,
    resolution: "D",
    symbol: getTicker(symbol),
    to,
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
  return finnhubRequest<MarketNewsItem[]>("/company-news", {
    from: getDateDaysAgo(14),
    symbol: getTicker(symbol),
    to: new Date().toISOString().slice(0, 10),
  }).then((items) => items.slice(0, 6));
}

export async function getMarketNews(category = "general") {
  return finnhubRequest<MarketNewsItem[]>("/news", {
    category,
  }).then((items) => items.slice(0, 8));
}
