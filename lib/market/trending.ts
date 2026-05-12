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

export const fortune500Stocks: TrackedTrendingStock[] = [
  { symbol: "WMT", sector: "Retail", reason: "Scale retail bellwether" },
  { symbol: "AMZN", sector: "Consumer internet", reason: "Commerce and cloud leader" },
  { symbol: "AAPL", sector: "Technology", reason: "Consumer device and services giant" },
  { symbol: "CVS", sector: "Healthcare", reason: "Retail pharmacy and care services" },
  { symbol: "UNH", sector: "Healthcare", reason: "Managed care heavyweight" },
  { symbol: "BRK.B", sector: "Financials", reason: "Diversified conglomerate exposure" },
  { symbol: "XOM", sector: "Energy", reason: "Integrated energy major" },
  { symbol: "MCK", sector: "Healthcare", reason: "Medical distribution leader" },
  { symbol: "COST", sector: "Retail", reason: "Membership retail compounder" },
  { symbol: "JPM", sector: "Financials", reason: "Money-center banking leader" },
  { symbol: "GOOGL", sector: "Communication services", reason: "Search and cloud scale" },
  { symbol: "HD", sector: "Retail", reason: "Home improvement bellwether" },
  { symbol: "PG", sector: "Consumer staples", reason: "Global brand portfolio" },
  { symbol: "V", sector: "Financials", reason: "Payments network leader" },
  { symbol: "MA", sector: "Financials", reason: "Global card network" },
  { symbol: "BAC", sector: "Financials", reason: "Large-cap consumer bank" },
  { symbol: "CVX", sector: "Energy", reason: "Integrated oil major" },
  { symbol: "KO", sector: "Consumer staples", reason: "Global beverage leader" },
  { symbol: "PEP", sector: "Consumer staples", reason: "Snacks and beverage portfolio" },
  { symbol: "ABBV", sector: "Healthcare", reason: "Pharma and immunology exposure" },
];

export function pickFortune500Stocks(count: number) {
  const pool = [...fortune500Stocks];

  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [pool[index], pool[swapIndex]] = [pool[swapIndex], pool[index]];
  }

  return pool.slice(0, count);
}
