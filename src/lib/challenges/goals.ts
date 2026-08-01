export type GoalRule = {
  maxBuyAmount?: number;
  maxSales?: number;
  minProfit?: number;
  minProfitableSales?: number;
  minProfitableSymbols?: number;
  profitableSymbols?: string[];
  requireClosed?: boolean;
  requireLoss?: boolean;
  requireNoLoss?: boolean;
  requiredGroups?: string[][];
  singleSymbolOnly?: boolean;
};

export type GoalTrade = {
  realized_gain_loss: number | null;
  side: string | null;
  symbol: string | null;
  total_amount: number | null;
};

export type GoalProgress = {
  completed: boolean;
  description: string;
  realizedProfit: number;
  sales: number;
};

export function evaluateGoalRule(
  rule: GoalRule,
  trades: GoalTrade[],
  holdingsCount = 0
): GoalProgress {
  const sales = trades.filter((trade) => trade.side === "sell");
  const buys = trades.filter((trade) => trade.side === "buy");
  const realizedProfit = roundMoney(
    sales.reduce((sum, trade) => sum + Number(trade.realized_gain_loss ?? 0), 0)
  );
  const profitableSales = sales.filter(
    (trade) => Number(trade.realized_gain_loss ?? 0) > 0
  );
  const profitableSymbols = new Set(
    profitableSales.map((trade) => trade.symbol?.toUpperCase()).filter(Boolean)
  );
  const allSymbols = new Set(
    trades.map((trade) => trade.symbol?.toUpperCase()).filter(Boolean)
  );
  const groupsSatisfied = (rule.requiredGroups ?? []).every((group) =>
    group.some((symbol) => profitableSymbols.has(symbol))
  );
  const completed =
    realizedProfit >= (rule.minProfit ?? 0) &&
    profitableSales.length >= (rule.minProfitableSales ?? 0) &&
    profitableSymbols.size >= (rule.minProfitableSymbols ?? 0) &&
    (!rule.profitableSymbols ||
      rule.profitableSymbols.every((symbol) => profitableSymbols.has(symbol))) &&
    (!rule.requireLoss ||
      sales.some((trade) => Number(trade.realized_gain_loss ?? 0) < 0)) &&
    (!rule.requireNoLoss ||
      sales.every((trade) => Number(trade.realized_gain_loss ?? 0) > 0)) &&
    (!rule.maxSales || sales.length <= rule.maxSales) &&
    (!rule.maxBuyAmount ||
      buys.every((trade) => Number(trade.total_amount ?? 0) <= rule.maxBuyAmount!)) &&
    (!rule.singleSymbolOnly || allSymbols.size <= 1) &&
    (!rule.requireClosed || holdingsCount === 0) &&
    groupsSatisfied;

  return {
    completed,
    description: `${roundMoney(realizedProfit)} / ${rule.minProfit ?? 0} realized`,
    realizedProfit,
    sales: sales.length,
  };
}

function roundMoney(value: number) {
  return Number(value.toFixed(2));
}
