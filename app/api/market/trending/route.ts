import { apiOk } from "@/lib/api/responses";
import { getCompanyProfile, getStockQuote } from "@/lib/market/finnhub";
import { trackedTrendingStocks } from "@/lib/market/trending";

export const dynamic = "force-dynamic";

export async function GET() {
  const results = await Promise.allSettled(
    trackedTrendingStocks.map(async (tracked) => {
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
    trackedAt: new Date().toISOString(),
    stocks: results
      .map((result, index) =>
        result.status === "fulfilled"
          ? result.value
          : {
              ...trackedTrendingStocks[index],
              change: 0,
              changePercent: 0,
              exchange: "US",
              logo: "",
              name: trackedTrendingStocks[index].symbol,
              price: 0,
            }
      )
      .filter(Boolean),
  });
}
