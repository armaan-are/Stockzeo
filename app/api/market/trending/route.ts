import { apiOk } from "@/lib/api/responses";
import { guardPublicRead, routeError } from "@/lib/api/guards";
import { getMostClickedSymbols } from "@/lib/market/clicks";
import { getCompanyProfile, getStockQuote } from "@/lib/market/finnhub";
import {
  discoveryRails,
  pickFortune500Stocks,
  trackedTrendingStocks,
} from "@/lib/market/trending";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    guardPublicRead(request, {
      limit: 60,
      scope: "market-trending",
      windowMs: 60_000,
    });
  const mostClicked = await getMostClickedSymbols(8);
  const clickedSymbols = mostClicked.map((item) => item.symbol);
  const trendingCandidates = clickedSymbols.length
    ? clickedSymbols.map((symbol) => {
        const fallback = trackedTrendingStocks.find((item) => item.symbol === symbol);
        return {
          reason: fallback?.reason ?? `Clicked ${mostClicked.find((item) => item.symbol === symbol)?.clickCount ?? 0} times by users`,
          sector: fallback?.sector ?? "Popular",
          symbol,
        };
      })
    : trackedTrendingStocks;
  const spotlightCandidates = pickFortune500Stocks(6);
  const results = await Promise.allSettled(
    trendingCandidates.map(async (tracked) => {
      const [quote, profile] = await Promise.all([
        getStockQuote(tracked.symbol),
        getCompanyProfile(tracked.symbol),
      ]);

      return {
        ...tracked,
        name: profile.name || tracked.symbol,
        logo: profile.logo || "",
        price: quote.currentPrice,
        change: quote.change,
        changePercent: quote.changePercent,
        exchange: profile.exchange || "US",
      };
    })
  );
  const spotlightResults = await Promise.allSettled(
    spotlightCandidates.map(async (tracked) => {
      const [quote, profile] = await Promise.all([
        getStockQuote(tracked.symbol),
        getCompanyProfile(tracked.symbol),
      ]);

      return {
        ...tracked,
        name: profile.name || tracked.symbol,
        logo: profile.logo || "",
        price: quote.currentPrice,
        change: quote.change,
        changePercent: quote.changePercent,
        exchange: profile.exchange || "US",
      };
    })
  );

  return apiOk({
    source: clickedSymbols.length ? "clicks" : "fallback",
    trackedAt: new Date().toISOString(),
    rails: discoveryRails,
    stocks: results
      .map((result, index) =>
        result.status === "fulfilled"
          ? result.value
          : {
              ...trendingCandidates[index],
              change: 0,
              changePercent: 0,
              exchange: "US",
              logo: "",
              name: trendingCandidates[index].symbol,
              price: 0,
            }
      )
      .filter(Boolean),
    spotlight: spotlightResults
      .map((result, index) =>
        result.status === "fulfilled"
          ? result.value
          : {
              ...spotlightCandidates[index],
              change: 0,
              changePercent: 0,
              exchange: "US",
              logo: "",
              name: spotlightCandidates[index].symbol,
              price: 0,
            }
      )
      .filter(Boolean),
  });
  } catch (error) {
    return routeError(error, "Unable to load trending stocks.", 503);
  }
}
