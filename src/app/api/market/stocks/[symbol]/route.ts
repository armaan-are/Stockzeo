import { apiOk } from "@/lib/api/responses";
import { requestError } from "@/lib/api/errors";
import { guardPublicRead, routeError } from "@/lib/api/guards";
import type { CompanyProfile } from "@/lib/market/finnhub";
import {
  getCandles,
  getCompanyNews,
  getCompanyProfile,
  getStockQuote,
} from "@/lib/market/finnhub";
import {
  normalizeMarketSymbol,
  parseMarketRange,
  type MarketRange,
} from "@/lib/market/request";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ symbol: string }> }
) {
  const { symbol: rawSymbol } = await context.params;

  try {
    await guardPublicRead(request, {
      limit: 90,
      scope: "market-stock-detail",
      windowMs: 60_000,
    });

    const { searchParams } = new URL(request.url);
    const symbol = normalizeMarketSymbol(rawSymbol);
    const range = parseMarketRange(searchParams);

    if (!symbol) {
      throw requestError("Enter a valid stock symbol.", 400, "invalid_symbol");
    }

    if (!range) {
      throw requestError("Enter a valid chart range.", 400, "invalid_range");
    }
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
      "Unable to load stock details.",
      error instanceof Error && error.name === "RateLimitError" ? 429 : 503
    );
  }
}

function getProviderWarning(area: string, reason: unknown) {
  void reason;
  const labels: Record<string, string> = {
    "historical prices": "Historical price data",
    news: "Company news",
    profile: "Company profile",
  };

  return `${labels[area] ?? "Market data"} is temporarily unavailable.`;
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
