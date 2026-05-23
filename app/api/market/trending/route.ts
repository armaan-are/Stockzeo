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
          const fallback = trackedTrendingStocks.find(
            (item) => item.symbol === symbol
          );
          return {
            reason:
              fallback?.reason ??
              `Clicked ${
                mostClicked.find((item) => item.symbol === symbol)
                  ?.clickCount ?? 0
              } times by users`,
            sector: fallback?.sector ?? "Popular",
            symbol,
          };
        })
      : trackedTrendingStocks;
    const spotlightCandidates = pickFortune500Stocks(6);
    const railCandidates = Object.values(discoveryRails).flat();
    const uniqueSymbols = Array.from(
      new Set(
        [...trendingCandidates, ...spotlightCandidates, ...railCandidates].map(
          (stock) => stock.symbol
        )
      )
    );
    const marketResults = await Promise.allSettled(
      uniqueSymbols.map(async (symbol) => {
        const [quote, profile] = await Promise.all([
          getStockQuote(symbol),
          getCompanyProfile(symbol),
        ]);

        return {
          change: quote.change,
          changePercent: quote.changePercent,
          exchange: profile.exchange || "US",
          logo: profile.logo || "",
          name: profile.name || symbol,
          price: quote.currentPrice,
          symbol,
        };
      })
    );
    const marketBySymbol = new Map(
      uniqueSymbols.map((symbol, index) => {
        const result = marketResults[index];
        const market =
          result.status === "fulfilled"
            ? result.value
            : {
                change: 0,
                changePercent: 0,
                exchange: "US",
                logo: "",
                name: symbol,
                price: 0,
                symbol,
              };

        return [symbol, market] as const;
      })
    );
    const withMarketData = <T extends { symbol: string }>(stocks: T[]) =>
      stocks.map((stock) => ({
        ...stock,
        ...marketBySymbol.get(stock.symbol),
      }));

    return apiOk({
      source: clickedSymbols.length ? "clicks" : "fallback",
      trackedAt: new Date().toISOString(),
      rails: Object.fromEntries(
        Object.entries(discoveryRails).map(([name, stocks]) => [
          name,
          withMarketData(stocks),
        ])
      ),
      stocks: withMarketData(trendingCandidates),
      spotlight: withMarketData(spotlightCandidates),
    });
  } catch (error) {
    return routeError(error, "Unable to load trending stocks.", 503);
  }
}
