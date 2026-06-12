import { apiOk } from "@/lib/api/responses";
import { guardPublicRead, routeError } from "@/lib/api/guards";
import type { CompanyProfile } from "@/lib/market/finnhub";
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
    await guardPublicRead(request, {
      limit: 90,
      scope: "market-stock-detail",
      windowMs: 60_000,
    });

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
      settledCandles.status === "rejected"
        ? getProviderWarning("historical prices", settledCandles.reason)
        : null,
    ].filter(Boolean);

    const candles =
      settledCandles.status === "fulfilled" && settledCandles.value.length
        ? settledCandles.value
        : [];

    return apiOk(
      {
        candles,
        news: settledNews.status === "fulfilled" ? settledNews.value : [],
        profile: settledProfile.status === "fulfilled" ? settledProfile.value : {},
        quote,
        warnings,
      },
      200,
      { maxAgeSeconds: 15 }
    );
  } catch (error) {
    return routeError(
      error,
      error instanceof Error ? error.message : "Unable to load stock details.",
      error instanceof Error && error.name === "RateLimitError" ? 429 : 503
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
    "5d": 5,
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
