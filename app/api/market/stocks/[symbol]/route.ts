import { apiError, apiOk } from "@/lib/api/responses";
import type { MarketQuote } from "@/lib/market/finnhub";
import {
  getCandles,
  getCompanyNews,
  getCompanyProfile,
  getStockQuote,
} from "@/lib/market/finnhub";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ symbol: string }> }
) {
  const { symbol } = await context.params;

  try {
    const quoteRequest = getStockQuote(symbol);
    const profileRequest = getCompanyProfile(symbol);
    const candlesRequest = getCandles(symbol, 180);
    const newsRequest = getCompanyNews(symbol);
    const [quote, settled] = await Promise.all([
      quoteRequest,
      Promise.allSettled([profileRequest, candlesRequest, newsRequest]),
    ]);
    const [settledProfile, settledCandles, settledNews] = settled;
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
        : getQuoteFallbackCandles(quote);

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

function getProviderWarning(area: string, reason: unknown) {
  const detail = reason instanceof Error ? reason.message : "provider failure";

  return `Finnhub ${area} unavailable: ${detail}`;
}

function getQuoteFallbackCandles(quote: MarketQuote) {
  const now = quote.timestamp || Math.floor(Date.now() / 1000);
  const values = [
    quote.previousClose,
    quote.open,
    quote.low,
    quote.high,
    quote.currentPrice,
  ].filter((value) => value > 0);

  return values.map((close, index) => ({
    close,
    high: close,
    low: close,
    open: close,
    time: now - (values.length - index - 1) * 60 * 60,
    volume: 0,
  }));
}
