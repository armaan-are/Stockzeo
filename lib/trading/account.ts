import type { SupabaseClient } from "@supabase/supabase-js";

export type AccountHolding = {
  average_cost: number | null;
  company_name: string | null;
  current_price: number | null;
  daily_change_percent: number | null;
  id: number;
  quantity: number | null;
  symbol: string | null;
};

export type AccountPortfolio = {
  cash_balance: number | null;
  daily_change_amount: number | null;
  daily_change_percent: number | null;
  realized_gain_loss: number | null;
  starting_balance: number | null;
  total_value: number | null;
  unrealized_gain_loss: number | null;
};

export type AccountTrade = {
  created_at: string | null;
  id: number;
  price: number | null;
  quantity: number | null;
  side: string | null;
  symbol: string | null;
  total_amount: number | null;
};

export function toMoney(value: number) {
  return Number(value.toFixed(2));
}

export function toPrice(value: number) {
  return Number(value.toFixed(4));
}

export async function getAccountSnapshot(
  supabase: SupabaseClient,
  userId: string
) {
  const [portfolioResult, holdingsResult, tradesResult] = await Promise.all([
    supabase
      .from("portfolios")
      .select(
        "cash_balance,starting_balance,total_value,daily_change_amount,daily_change_percent,unrealized_gain_loss,realized_gain_loss"
      )
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("holdings")
      .select(
        "id,symbol,company_name,quantity,average_cost,current_price,daily_change_percent"
      )
      .eq("user_id", userId)
      .order("symbol", { ascending: true }),
    supabase
      .from("trades")
      .select("id,symbol,side,quantity,price,total_amount,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  if (portfolioResult.error) {
    throw new Error(portfolioResult.error.message);
  }

  if (holdingsResult.error) {
    throw new Error(holdingsResult.error.message);
  }

  if (tradesResult.error) {
    throw new Error(tradesResult.error.message);
  }

  const holdings = (holdingsResult.data ?? []) as AccountHolding[];
  const portfolio = portfolioResult.data as AccountPortfolio | null;
  const investedValue = toMoney(
    holdings.reduce(
      (total, holding) =>
        total +
        Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0),
      0
    )
  );

  return {
    holdings,
    portfolio: portfolio ? { ...portfolio, total_value: investedValue } : null,
    trades: (tradesResult.data ?? []) as AccountTrade[],
  };
}

export async function writePortfolioSnapshot(
  supabase: SupabaseClient,
  userId: string,
  cashBalance: number,
  totalValue: number
) {
  const { error } = await supabase.from("portfolio_history").upsert(
    {
      user_id: userId,
      cash_balance: toMoney(cashBalance),
      recorded_on: new Date().toISOString().slice(0, 10),
      total_value: toMoney(totalValue),
    },
    { onConflict: "user_id,recorded_on" }
  );

  if (error) {
    throw new Error(error.message);
  }
}
