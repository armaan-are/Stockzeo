import type { GoalRule } from "./goals";

type CatalogChallenge = {
  achievementSlug?: string;
  allowedSymbols?: string[];
  bankroll: number;
  cadence?: "daily" | "monthly";
  description: string;
  kind: "competition" | "goal";
  rules?: GoalRule;
  scoringMode?: string;
  scope?: "campus" | "global";
  slug: string;
  subtitle: string;
  title: string;
};

const megaCaps = ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META"];
const etfs = ["SPY", "QQQ", "DIA", "IWM"];
const staples = ["KO", "PEP", "WMT", "PG"];

export const goalChallengeCatalog: CatalogChallenge[] = [
  {
    achievementSlug: "goal-budget-stock-cash-out",
    allowedSymbols: ["SOFI", "LCID", "PLUG", "OPEN", "CLOV", "SOUN"],
    bankroll: 2000,
    description: "Sell from a curated set of lower-priced stocks and lock in $100 of paper profit.",
    kind: "goal",
    rules: { minProfit: 100 },
    slug: "budget-stock-cash-out",
    subtitle: "Make $100 selling from the budget-stock list.",
    title: "Budget Stock Cash-Out",
  },
  {
    achievementSlug: "goal-first-green-exit",
    bankroll: 250,
    description: "Practice one clean exit by selling a position for at least $5 of profit.",
    kind: "goal",
    rules: { minProfit: 5, minProfitableSales: 1 },
    slug: "first-green-exit",
    subtitle: "Close your first profitable trade.",
    title: "First Green Exit",
  },
  {
    achievementSlug: "goal-green-hat-trick",
    bankroll: 500,
    description: "Complete three profitable sell orders inside one focused bankroll.",
    kind: "goal",
    rules: { minProfitableSales: 3 },
    slug: "green-hat-trick",
    subtitle: "Put together three winning exits.",
    title: "Green Hat Trick",
  },
  {
    achievementSlug: "goal-tiny-stack-climb",
    bankroll: 100,
    description: "Start small and lock in $10 of realized profit.",
    kind: "goal",
    rules: { minProfit: 10 },
    slug: "tiny-stack-climb",
    subtitle: "Grow a $100 bankroll by $10.",
    title: "Tiny Stack Climb",
  },
  {
    achievementSlug: "goal-mega-cap-step",
    allowedSymbols: megaCaps,
    bankroll: 1000,
    description: "Trade only established technology leaders and realize $25 in gains.",
    kind: "goal",
    rules: { minProfit: 25 },
    slug: "mega-cap-step",
    subtitle: "Make $25 with market leaders.",
    title: "Mega Cap Step",
  },
  {
    achievementSlug: "goal-etf-easy-mode",
    allowedSymbols: etfs,
    bankroll: 750,
    description: "Use broad-market ETFs to finish with $15 in realized gains.",
    kind: "goal",
    rules: { minProfit: 15 },
    slug: "etf-easy-mode",
    subtitle: "Trade the broad market, not single names.",
    title: "ETF Easy Mode",
  },
  {
    achievementSlug: "goal-steady-hands",
    allowedSymbols: staples,
    bankroll: 750,
    description: "Work with familiar consumer names and realize $15 in profit.",
    kind: "goal",
    rules: { minProfit: 15 },
    slug: "steady-hands",
    subtitle: "Take a calmer route to $15.",
    title: "Steady Hands",
  },
  {
    achievementSlug: "goal-bank-shot",
    allowedSymbols: ["JPM", "BAC", "WFC", "C"],
    bankroll: 750,
    description: "Use banking stocks to realize $20 of paper profit.",
    kind: "goal",
    rules: { minProfit: 20 },
    slug: "bank-shot",
    subtitle: "Make $20 trading major banks.",
    title: "Bank Shot",
  },
  {
    achievementSlug: "goal-road-trip-returns",
    allowedSymbols: ["F", "GM", "UBER"],
    bankroll: 750,
    description: "Choose from transport and mobility names and realize $20.",
    kind: "goal",
    rules: { minProfit: 20 },
    slug: "road-trip-returns",
    subtitle: "Drive your bankroll up by $20.",
    title: "Road Trip Returns",
  },
  {
    achievementSlug: "goal-tech-pair",
    allowedSymbols: megaCaps,
    bankroll: 1000,
    description: "Profitably sell two different mega-cap technology names.",
    kind: "goal",
    rules: { minProfitableSymbols: 2 },
    slug: "tech-pair",
    subtitle: "Find two winners in big tech.",
    title: "Tech Pair",
  },
  {
    achievementSlug: "goal-one-ticker-wonder",
    bankroll: 500,
    description: "Choose one symbol only and realize $30 of profit from it.",
    kind: "goal",
    rules: { minProfit: 30, singleSymbolOnly: true },
    slug: "one-ticker-wonder",
    subtitle: "Focus on one stock for $30.",
    title: "One-Ticker Wonder",
  },
  {
    achievementSlug: "goal-three-symbol-finish",
    bankroll: 1000,
    description: "Profitably sell three distinct symbols while realizing at least $25.",
    kind: "goal",
    rules: { minProfit: 25, minProfitableSymbols: 3 },
    slug: "three-symbol-finish",
    subtitle: "Win across three names.",
    title: "Three-Symbol Finish",
  },
  {
    achievementSlug: "goal-bounce-back",
    bankroll: 500,
    description: "Take one realized loss, recover, and finish with at least $10 realized profit.",
    kind: "goal",
    rules: { minProfit: 10, requireLoss: true },
    slug: "bounce-back",
    subtitle: "Recover from a losing exit.",
    title: "Bounce Back",
  },
  {
    achievementSlug: "goal-clean-sheet",
    bankroll: 500,
    description: "Finish three profitable sales without realizing a losing sale.",
    kind: "goal",
    rules: { minProfit: 15, minProfitableSales: 3, requireNoLoss: true },
    slug: "clean-sheet",
    subtitle: "Three green sales for $15.",
    title: "Clean Sheet",
  },
  {
    achievementSlug: "goal-two-exit-sprint",
    bankroll: 300,
    description: "Realize $10 in profit in no more than two sell orders.",
    kind: "goal",
    rules: { maxSales: 2, minProfit: 10 },
    slug: "two-exit-sprint",
    subtitle: "Make two exits count.",
    title: "Two-Exit Sprint",
  },
  {
    achievementSlug: "goal-fractional-flip",
    bankroll: 150,
    description: "Keep every buy order at $50 or less and realize $5 in profit.",
    kind: "goal",
    rules: { maxBuyAmount: 50, minProfit: 5 },
    slug: "fractional-flip",
    subtitle: "Small orders, measurable progress.",
    title: "Fractional Flip",
  },
  {
    achievementSlug: "goal-etf-duo",
    allowedSymbols: ["SPY", "QQQ"],
    bankroll: 1000,
    description: "Complete profitable sales in both SPY and QQQ.",
    kind: "goal",
    rules: { profitableSymbols: ["SPY", "QQQ"] },
    slug: "etf-duo",
    subtitle: "Profitably close both ETF positions.",
    title: "ETF Duo",
  },
  {
    achievementSlug: "goal-blue-chip-trio",
    allowedSymbols: megaCaps,
    bankroll: 2000,
    description: "Profitably sell three distinct mega-cap names.",
    kind: "goal",
    rules: { minProfitableSymbols: 3 },
    slug: "blue-chip-trio",
    subtitle: "Earn green exits across big tech.",
    title: "Blue Chip Trio",
  },
  {
    achievementSlug: "goal-close-it-green",
    bankroll: 750,
    description: "Realize $30 and finish with no remaining open challenge holdings.",
    kind: "goal",
    rules: { minProfit: 30, requireClosed: true },
    slug: "close-it-green",
    subtitle: "Finish profitable and fully in cash.",
    title: "Close It Green",
  },
  {
    achievementSlug: "goal-balanced-basket",
    allowedSymbols: [...etfs, ...megaCaps, ...staples],
    bankroll: 1500,
    description: "Profitably sell an ETF, a mega cap, and a consumer staple for at least $25 total.",
    kind: "goal",
    rules: { minProfit: 25, requiredGroups: [etfs, megaCaps, staples] },
    slug: "balanced-basket",
    subtitle: "Profit across three market groups.",
    title: "Balanced Basket",
  },
];

const competitionTemplates = [
  {
    cadence: "daily" as const,
    scoringMode: "realized_profit",
    slug: "most-profit-today",
    subtitle: "Make the most realized profit before today's close.",
    title: "Most Profit Today",
  },
  {
    cadence: "monthly" as const,
    scoringMode: "realized_profit",
    slug: "most-profit-month",
    subtitle: "Finish the month with the most realized profit.",
    title: "Most Profit This Month",
  },
  {
    cadence: "monthly" as const,
    scoringMode: "realized_loss",
    slug: "biggest-loss-month",
    subtitle: "A reverse board for the boldest paper losses.",
    title: "Biggest Loss This Month",
  },
  {
    cadence: "monthly" as const,
    scoringMode: "realized_return",
    slug: "highest-return-month",
    subtitle: "Rank by realized percentage return this month.",
    title: "Highest Return This Month",
  },
  {
    cadence: "monthly" as const,
    scoringMode: "benchmark_spy",
    slug: "beat-spy-month",
    subtitle: "Outperform the S&P 500 proxy, SPY.",
    title: "Beat the S&P 500 This Month",
  },
];

export const competitionChallengeCatalog: CatalogChallenge[] = [
  ...competitionTemplates.map((template) => ({
    ...template,
    bankroll: 10000,
    description: `${template.subtitle} Positions are automatically sold when the round settles.`,
    kind: "competition" as const,
    scope: "global" as const,
  })),
  ...competitionTemplates.map((template) => ({
    ...template,
    bankroll: 10000,
    description: `${template.subtitle} This private round is visible only to verified schoolmates.`,
    kind: "competition" as const,
    scope: "campus" as const,
    slug: `campus-${template.slug}`,
    title: `Campus: ${template.title}`,
  })),
];

export const challengeCatalog = [
  ...goalChallengeCatalog,
  ...competitionChallengeCatalog,
];

export const goalAchievementSeeds = goalChallengeCatalog.map((challenge, index) => ({
  description: `Complete ${challenge.title} in a challenge bankroll.`,
  display_order: 20 + index,
  icon: `G${index + 1}`,
  name: challenge.title,
  slug: challenge.achievementSlug as string,
}));
