import type {
  AccountHolding,
  AccountPortfolio,
  AccountTrade,
} from "@/lib/trading/account";
import {
  getGuestPortfolioMetrics,
  type GuestPortfolioState,
} from "@/lib/guest/portfolio";

export type GuestAccountSnapshot = {
  holdings: AccountHolding[];
  portfolio: AccountPortfolio;
  trades: AccountTrade[];
};

export function guestPortfolioToAccountSnapshot(
  state: GuestPortfolioState
): GuestAccountSnapshot {
  const metrics = getGuestPortfolioMetrics(state);
  const priorHistory = state.history.at(-2);
  const dailyChangeAmount = priorHistory
    ? Number((metrics.accountValue - priorHistory.totalValue).toFixed(2))
    : 0;
  const dailyChangePercent =
    priorHistory && priorHistory.totalValue > 0
      ? Number(((dailyChangeAmount / priorHistory.totalValue) * 100).toFixed(4))
      : 0;

  return {
    holdings: state.holdings.map((holding, index) => ({
      average_cost: holding.averageCost,
      company_name: holding.companyName,
      current_price: holding.currentPrice,
      daily_change_percent: holding.dailyChangePercent,
      id: index + 1,
      quantity: holding.quantity,
      symbol: holding.symbol,
    })),
    portfolio: {
      cash_balance: state.cashBalance,
      daily_change_amount: dailyChangeAmount,
      daily_change_percent: dailyChangePercent,
      net_contributions: 0,
      realized_gain_loss: state.realizedGainLoss,
      starting_balance: state.startingBalance,
      total_value: metrics.holdingsValue,
      unrealized_gain_loss: metrics.unrealizedGainLoss,
    },
    trades: state.trades.map((trade, index) => ({
      created_at: trade.createdAt,
      id: state.sequence - index,
      price: trade.price,
      quantity: trade.quantity,
      side: trade.side,
      symbol: trade.symbol,
      total_amount: trade.totalAmount,
    })),
  };
}

export function emptyGuestAccountSnapshot(): GuestAccountSnapshot {
  return {
    holdings: [],
    portfolio: {
      cash_balance: 1000,
      daily_change_amount: 0,
      daily_change_percent: 0,
      net_contributions: 0,
      realized_gain_loss: 0,
      starting_balance: 1000,
      total_value: 0,
      unrealized_gain_loss: 0,
    },
    trades: [],
  };
}
