export type TrackedTrendingStock = {
  reason: string;
  sector: string;
  symbol: string;
};

export const trackedTrendingStocks: TrackedTrendingStock[] = [
  {
    reason: "Mega-cap AI infrastructure and data-center demand",
    sector: "Semiconductors",
    symbol: "NVDA",
  },
  {
    reason: "Consumer hardware cycle and services revenue",
    sector: "Technology",
    symbol: "AAPL",
  },
  {
    reason: "Cloud, enterprise AI, and durable software margins",
    sector: "Software",
    symbol: "MSFT",
  },
  {
    reason: "EV volume, autonomy narrative, and margin recovery",
    sector: "Automotive",
    symbol: "TSLA",
  },
  {
    reason: "E-commerce scale and cloud operating leverage",
    sector: "Consumer internet",
    symbol: "AMZN",
  },
  {
    reason: "Search, ads, cloud, and AI product distribution",
    sector: "Communication services",
    symbol: "GOOGL",
  },
];
