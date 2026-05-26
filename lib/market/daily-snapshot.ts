import { readMarketCache } from "@/lib/market/cache";
import { getMostClickedSymbols } from "@/lib/market/clicks";
import { getCompanyProfile, getStockQuote } from "@/lib/market/finnhub";
import {
  discoveryRails,
  pickFortune500Stocks,
  trackedTrendingStocks,
  type TrackedTrendingStock,
} from "@/lib/market/trending";

const DAY_MS = 24 * 60 * 60 * 1000;
const DISPLAY_QUOTE_TTL_MS = 5 * 60 * 1000;
const MARKET_TIME_ZONE = "America/New_York";

export type DailyMarketStock = TrackedTrendingStock & {
  change: number;
  changePercent: number;
  exchange: string;
  logo: string;
  name: string;
  price: number;
};

export type DailyMarketSnapshot = {
  marketDate: string;
  rails: Record<string, DailyMarketStock[]>;
  source: "clicks" | "fallback";
  spotlight: DailyMarketStock[];
  stocks: DailyMarketStock[];
  trackedAt: string;
};

function getMarketDate() {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: MARKET_TIME_ZONE,
    year: "numeric",
  }).format(new Date());
}

async function buildDailyMarketSnapshot(marketDate: string): Promise<DailyMarketSnapshot> {
  const mostClicked = await getMostClickedSymbols(8);
  const clickedSymbols = mostClicked.map((item) => item.symbol);
  const trendingCandidates = clickedSymbols.length
    ? clickedSymbols.map((symbol) => {
        const fallback = trackedTrendingStocks.find((item) => item.symbol === symbol);

        return {
          reason:
            fallback?.reason ??
            `Clicked ${
              mostClicked.find((item) => item.symbol === symbol)?.clickCount ?? 0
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
        getStockQuote(symbol, { refreshMs: DISPLAY_QUOTE_TTL_MS }),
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

      return [
        symbol,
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
            },
      ] as const;
    })
  );
  const withMarketData = (stocks: TrackedTrendingStock[]) =>
    stocks.map((stock) => ({
      ...stock,
      ...marketBySymbol.get(stock.symbol)!,
    }));

  return {
    marketDate,
    rails: Object.fromEntries(
      Object.entries(discoveryRails).map(([name, stocks]) => [
        name,
        withMarketData(stocks),
      ])
    ),
    source: clickedSymbols.length ? "clicks" : "fallback",
    spotlight: withMarketData(spotlightCandidates),
    stocks: withMarketData(trendingCandidates),
    trackedAt: new Date().toISOString(),
  };
}

export async function getDailyMarketSnapshot() {
  const marketDate = getMarketDate();

  return readMarketCache({
    key: `market:daily-snapshot:${marketDate}`,
    load: () => buildDailyMarketSnapshot(marketDate),
    staleMs: DAY_MS * 3,
    ttlMs: DAY_MS * 2,
  });
}
