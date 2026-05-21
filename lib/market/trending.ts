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
  { reason: "Payments volume and durable network economics", sector: "Financials", symbol: "V" },
  { reason: "Global card network and consumer spending proxy", sector: "Financials", symbol: "MA" },
  { reason: "Money-center banking and credit cycle visibility", sector: "Financials", symbol: "JPM" },
  { reason: "Retail scale and consumer staples demand", sector: "Retail", symbol: "WMT" },
  { reason: "Membership retail and resilient traffic", sector: "Retail", symbol: "COST" },
  { reason: "Managed care scale and healthcare spending", sector: "Healthcare", symbol: "UNH" },
  { reason: "Pharma pipeline and defensive healthcare exposure", sector: "Healthcare", symbol: "LLY" },
  { reason: "Integrated energy cash flow and oil exposure", sector: "Energy", symbol: "XOM" },
  { reason: "Energy major with global upstream exposure", sector: "Energy", symbol: "CVX" },
  { reason: "Semiconductor manufacturing and AI supply chain", sector: "Semiconductors", symbol: "AMD" },
  { reason: "Chip equipment demand and foundry expansion", sector: "Semiconductors", symbol: "AVGO" },
];

export const discoveryRails: Record<string, TrackedTrendingStock[]> = {
  "Mega-cap tech": [
    { symbol: "AAPL", sector: "Technology", reason: "Consumer hardware and services" },
    { symbol: "MSFT", sector: "Software", reason: "Cloud and enterprise AI" },
    { symbol: "GOOGL", sector: "Communication services", reason: "Search, ads, and cloud" },
    { symbol: "META", sector: "Communication services", reason: "Ads, AI, and social platforms" },
    { symbol: "AMZN", sector: "Consumer internet", reason: "Commerce and cloud scale" },
    { symbol: "NFLX", sector: "Communication services", reason: "Streaming and media margins" },
  ],
  Semiconductors: [
    { symbol: "NVDA", sector: "Semiconductors", reason: "AI accelerators" },
    { symbol: "AMD", sector: "Semiconductors", reason: "CPU and GPU cycle" },
    { symbol: "AVGO", sector: "Semiconductors", reason: "Networking and custom silicon" },
    { symbol: "QCOM", sector: "Semiconductors", reason: "Mobile chips and licensing" },
    { symbol: "INTC", sector: "Semiconductors", reason: "Foundry turnaround" },
    { symbol: "TSM", sector: "Semiconductors", reason: "Global chip fabrication" },
  ],
  Financials: [
    { symbol: "JPM", sector: "Financials", reason: "Money-center banking" },
    { symbol: "BAC", sector: "Financials", reason: "Consumer bank cycle" },
    { symbol: "V", sector: "Financials", reason: "Payment rails" },
    { symbol: "MA", sector: "Financials", reason: "Card network" },
    { symbol: "AXP", sector: "Financials", reason: "Premium consumer credit" },
    { symbol: "BRK.B", sector: "Financials", reason: "Diversified capital allocator" },
  ],
  Consumer: [
    { symbol: "WMT", sector: "Retail", reason: "Retail traffic" },
    { symbol: "COST", sector: "Retail", reason: "Membership retail" },
    { symbol: "HD", sector: "Retail", reason: "Home improvement" },
    { symbol: "NKE", sector: "Consumer discretionary", reason: "Brand turnaround" },
    { symbol: "MCD", sector: "Restaurants", reason: "Global franchise demand" },
    { symbol: "SBUX", sector: "Restaurants", reason: "Traffic and margin recovery" },
  ],
  Healthcare: [
    { symbol: "UNH", sector: "Healthcare", reason: "Managed care" },
    { symbol: "LLY", sector: "Healthcare", reason: "Pharma pipeline" },
    { symbol: "JNJ", sector: "Healthcare", reason: "Defensive healthcare" },
    { symbol: "ABBV", sector: "Healthcare", reason: "Immunology and pharma" },
    { symbol: "PFE", sector: "Healthcare", reason: "Pharma reset" },
    { symbol: "MRK", sector: "Healthcare", reason: "Oncology and vaccines" },
  ],
  Energy: [
    { symbol: "XOM", sector: "Energy", reason: "Integrated oil" },
    { symbol: "CVX", sector: "Energy", reason: "Global upstream" },
    { symbol: "COP", sector: "Energy", reason: "Exploration and production" },
    { symbol: "SLB", sector: "Energy", reason: "Oilfield services" },
    { symbol: "EOG", sector: "Energy", reason: "Shale producer" },
    { symbol: "OXY", sector: "Energy", reason: "Oil leverage" },
  ],
};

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
