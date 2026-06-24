import { readMarketCache } from "@/lib/market/cache";
import { getCandles, getCompanyProfile, getStockQuote } from "@/lib/market/finnhub";
import { discoveryRails, trackedTrendingStocks } from "@/lib/market/trending";

const MOVERS_TTL_MS = 5 * 60 * 1000;
const MOVERS_STALE_MS = 30 * 60 * 1000;
const MAX_MOVER_CANDIDATES = 18;
const MAX_MOVERS = 8;
const MAX_SPARKLINE_POINTS = 28;

export type MarketMover = {
  change: number;
  changePercent: number;
  exchange: string;
  logo: string;
  name: string;
  price: number;
  sector: string;
  sparkline: number[];
  symbol: string;
};

function compactSparkline(values: number[]) {
  const validValues = values.filter((value) => Number.isFinite(value) && value > 0);

  if (validValues.length <= MAX_SPARKLINE_POINTS) {
    return validValues;
  }

  const step = (validValues.length - 1) / (MAX_SPARKLINE_POINTS - 1);

  return Array.from({ length: MAX_SPARKLINE_POINTS }, (_, index) => {
    const sourceIndex = Math.round(index * step);
    return Number(validValues[sourceIndex].toFixed(4));
  });
}

function getMoverCandidates() {
  return Array.from(
    new Map(
      [...trackedTrendingStocks, ...Object.values(discoveryRails).flat()]
        .slice(0, MAX_MOVER_CANDIDATES)
        .map((stock) => [stock.symbol, stock])
    ).values()
  );
}

async function loadMarketMovers(): Promise<MarketMover[]> {
  const results = await Promise.allSettled(
    getMoverCandidates().map(async (stock) => {
      const [quote, profile, candles] = await Promise.all([
        getStockQuote(stock.symbol, { refreshMs: MOVERS_TTL_MS }),
        getCompanyProfile(stock.symbol).catch(() => null),
        getCandles(stock.symbol, 1, { interval: "1m", trailingHours: 8 }).catch(
          () => []
        ),
      ]);

      return {
        change: quote.change,
        changePercent: quote.changePercent,
        exchange: profile?.exchange || "US",
        logo: profile?.logo || "",
        name: profile?.name || stock.symbol,
        price: quote.currentPrice,
        sector: stock.sector,
        sparkline: compactSparkline(candles.map((candle) => candle.close)),
        symbol: stock.symbol,
      };
    })
  );

  return results
    .flatMap((result) => (result.status === "fulfilled" ? [result.value] : []))
    .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent))
    .slice(0, MAX_MOVERS);
}

export async function getMarketMovers() {
  return readMarketCache({
    key: "market:movers:v1",
    load: loadMarketMovers,
    staleMs: MOVERS_STALE_MS,
    ttlMs: MOVERS_TTL_MS,
  });
}
