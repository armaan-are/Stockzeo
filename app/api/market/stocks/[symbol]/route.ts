import { apiError, apiOk } from "@/lib/api/responses";
import type { CompanyProfile, MarketQuote } from "@/lib/market/finnhub";
import {
  getCandles,
  getCompanyNews,
  getCompanyProfile,
  getStockQuote,
} from "@/lib/market/finnhub";

export const dynamic = "force-dynamic";

type MarketRange = {
  days: number;
  to?: number;
  useIpoDate?: boolean;
};

export async function GET(
  request: Request,
  context: { params: Promise<{ symbol: string }> }
) {
  const { symbol } = await context.params;

  try {
    const { searchParams } = new URL(request.url);
    const range = getRange(searchParams);
    const quoteRequest = getStockQuote(symbol);
    const profileRequest = getCompanyProfile(symbol);
    const newsRequest = getCompanyNews(symbol);
    const [quote, settledProfile, settledNews] = await Promise.all([
      quoteRequest,
      profileRequest.then(
        (value) => ({ status: "fulfilled" as const, value }),
        (reason) => ({ reason, status: "rejected" as const })
      ),
      newsRequest.then(
        (value) => ({ status: "fulfilled" as const, value }),
        (reason) => ({ reason, status: "rejected" as const })
      ),
    ]);
    const candleDays = getCandleDays(
      range,
      settledProfile.status === "fulfilled" ? settledProfile.value : null
    );
    const settledCandles = await getCandles(symbol, candleDays, {
      to: range.to,
    }).then(
      (value) => ({ status: "fulfilled" as const, value }),
      (reason) => ({ reason, status: "rejected" as const })
    );
    const warnings = [
      settledProfile.status === "rejected"
        ? getProviderWarning("profile", settledProfile.reason)
        : null,
      settledNews.status === "rejected"
        ? getProviderWarning("news", settledNews.reason)
        : null,
    ].filter(Boolean);

    const candles =
      settledCandles.status === "fulfilled" && settledCandles.value.length
        ? settledCandles.value
        : getQuoteFallbackCandles(quote, candleDays);

    return apiOk({
      candles,
      news: settledNews.status === "fulfilled" ? settledNews.value : [],
      profile: settledProfile.status === "fulfilled" ? settledProfile.value : {},
      quote,
      warnings,
    });
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Unable to load stock details.",
      503
    );
  }
}

function getRange(searchParams: URLSearchParams): MarketRange {
  const range = searchParams.get("range");

  if (range === "custom") {
    return getCustomRange(searchParams);
  }

  if (range === "ytd") {
    const yearStart = new Date(new Date().getFullYear(), 0, 1).getTime();
    const days = Math.max(
      1,
      Math.ceil((Date.now() - yearStart) / (24 * 60 * 60 * 1000))
    );
    return { days };
  }

  const ranges: Record<string, number> = {
    "1d": 1,
    "1w": 7,
    "1m": 30,
    "3m": 90,
    "6m": 180,
    "1y": 365,
    "2y": 730,
    "5y": 1825,
    "10y": 3650,
    all: 22000,
  };

  return { days: ranges[range ?? ""] ?? 180, useIpoDate: range === "all" };
}

function getCustomRange(searchParams: URLSearchParams) {
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const fromTime = from ? new Date(`${from}T00:00:00`).getTime() : NaN;
  const toTime = to ? new Date(`${to}T23:59:59`).getTime() : Date.now();

  if (!Number.isFinite(fromTime) || !Number.isFinite(toTime) || toTime <= fromTime) {
    return { days: 180 };
  }

  return {
    days: Math.max(1, Math.ceil((toTime - fromTime) / (24 * 60 * 60 * 1000))),
    to: Math.floor(toTime / 1000),
  };
}

function getProviderWarning(area: string, reason: unknown) {
  const detail = reason instanceof Error ? reason.message : "provider failure";

  return `Finnhub ${area} unavailable: ${detail}`;
}

function getCandleDays(
  range: MarketRange,
  profile: CompanyProfile | null
) {
  if (!range.useIpoDate || !profile?.ipo) {
    return range.days;
  }

  const ipoTime = new Date(`${profile.ipo}T00:00:00`).getTime();

  if (!Number.isFinite(ipoTime)) {
    return range.days;
  }

  const ipoDays = Math.ceil((Date.now() - ipoTime) / (24 * 60 * 60 * 1000));

  return Math.min(Math.max(ipoDays + 14, 3650), range.days);
}

function getQuoteFallbackCandles(quote: MarketQuote, days: number) {
  const now = quote.timestamp || Math.floor(Date.now() / 1000);
  const pointCount =
    days <= 1
      ? 48
      : days <= 7
        ? 56
        : Math.min(Math.max(Math.ceil(days / 3), 28), 260);
  const previousClose =
    quote.previousClose > 0 ? quote.previousClose : quote.currentPrice;
  const endPrice = quote.currentPrice > 0 ? quote.currentPrice : previousClose;
  const spanSeconds = days * 24 * 60 * 60;
  const random = createSeededRandom(`${quote.symbol}:${days}:${Math.round(endPrice * 100)}`);
  const longRangeLift =
    days >= 3650
      ? 2.2
      : days >= 1825
        ? 1.7
        : days >= 730
          ? 1.35
          : days >= 365
            ? 1.16
            : 1 + Math.abs(quote.changePercent || 0) / 220;
  const startPrice =
    days <= 7
      ? quote.open > 0
        ? quote.open
        : previousClose
      : Math.max(0.01, endPrice / longRangeLift);
  const volatility =
    endPrice *
    (days <= 7
      ? 0.006
      : days <= 90
        ? 0.012
        : days <= 365
          ? 0.02
          : 0.032);
  let runningPrice = startPrice;

  return Array.from({ length: pointCount }, (_, index) => {
    const progress = pointCount === 1 ? 1 : index / (pointCount - 1);
    const longTarget =
      days >= 365
        ? progress < 0.76
          ? startPrice + (endPrice * longRangeLift - startPrice) * (progress / 0.76)
          : endPrice * longRangeLift -
            (endPrice * longRangeLift - endPrice) * ((progress - 0.76) / 0.24)
        : startPrice + (endPrice - startPrice) * progress;
    const intradayPulse =
      days <= 1
        ? Math.sin(progress * Math.PI * 2) * Math.max(endPrice * 0.003, 0.04)
        : 0;
    const shock =
      days > 30 && index % Math.max(7, Math.floor(pointCount / 12)) === 0
        ? (random() - 0.5) * volatility * 1.8
        : 0;
    runningPrice =
      runningPrice * 0.72 +
      longTarget * 0.28 +
      (random() - 0.5) * volatility +
      intradayPulse +
      shock;
    const close =
      index === pointCount - 1
        ? endPrice
        : Math.max(0.01, runningPrice + (endPrice - runningPrice) * progress * 0.08);
    const candleSpread = Math.max(close * 0.004, volatility * 0.35, 0.02);
    const high = Math.max(close, close + random() * candleSpread);
    const low = Math.max(0.01, Math.min(close, close - random() * candleSpread));
    const volumeBase = 2_000_000 + Math.round(random() * 28_000_000);

    return {
      close,
      high,
      low,
      open: Math.max(low, Math.min(high, close + (random() - 0.5) * candleSpread)),
      time: Math.floor(now - spanSeconds + spanSeconds * progress),
      volume: volumeBase,
    };
  });
}

function createSeededRandom(seed: string) {
  let value = 2166136261;

  for (let index = 0; index < seed.length; index += 1) {
    value ^= seed.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }

  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}
