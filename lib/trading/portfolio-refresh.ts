import { getStockQuote } from "@/lib/market/finnhub";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AccountHolding,
  AccountPortfolio,
  toMoney,
  toPrice,
  writePortfolioSnapshot,
} from "./account";

const REFRESH_SOURCE = "dashboard-open";
const DASHBOARD_QUOTE_TTL_MS = 5 * 60 * 1000;

type RefreshedHolding = AccountHolding & {
  quoteStatus: "fresh" | "stale";
};

type PortfolioRefreshResult = {
  holdings: AccountHolding[];
  portfolio: AccountPortfolio | null;
};

function getHoldingSymbol(holding: AccountHolding) {
  return holding.symbol?.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, "") ?? "";
}

function getPreviousValue({
  currentPrice,
  dailyChangePercent,
  previousClose,
  quantity,
}: {
  currentPrice: number;
  dailyChangePercent: number;
  previousClose?: number;
  quantity: number;
}) {
  if (previousClose && previousClose > 0) {
    return quantity * previousClose;
  }

  const changeMultiplier = 1 + dailyChangePercent / 100;

  if (changeMultiplier > 0) {
    return (quantity * currentPrice) / changeMultiplier;
  }

  return quantity * currentPrice;
}

export async function refreshPortfolioMarketSnapshot({
  holdings,
  portfolio,
  supabase,
  userId,
}: {
  holdings: AccountHolding[];
  portfolio: AccountPortfolio | null;
  supabase: SupabaseClient;
  userId: string;
}): Promise<PortfolioRefreshResult> {
  if (!portfolio) {
    return { holdings, portfolio };
  }

  if (!holdings.length) {
    const refreshedPortfolio = {
      ...portfolio,
      daily_change_amount: 0,
      daily_change_percent: 0,
      total_value: 0,
      unrealized_gain_loss: 0,
    };

    await persistPortfolioRefresh({
      portfolio: refreshedPortfolio,
      supabase,
      userId,
    });

    logPortfolioRefresh({
      failedSymbols: [],
      holdingsCount: 0,
      refreshedSymbols: [],
      totalValue: 0,
    });

    return { holdings, portfolio: refreshedPortfolio };
  }

  const quoteResults = await Promise.allSettled(
    holdings.map(async (holding) => {
      const symbol = getHoldingSymbol(holding);

      if (!symbol) {
        throw new Error("Holding is missing a symbol.");
      }

      return [
        holding.id,
        await getStockQuote(symbol, { refreshMs: DASHBOARD_QUOTE_TTL_MS }),
      ] as const;
    })
  );
  const quotesByHoldingId = new Map(
    quoteResults.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : []
    )
  );

  const refreshedHoldings: RefreshedHolding[] = holdings.map((holding) => {
    const quote = quotesByHoldingId.get(holding.id);

    if (!quote) {
      return {
        ...holding,
        quoteStatus: "stale",
      };
    }

    return {
      ...holding,
      current_price: toPrice(quote.currentPrice),
      daily_change_percent: Number(quote.changePercent.toFixed(4)),
      quoteStatus: "fresh",
    };
  });

  const totals = refreshedHoldings.reduce(
    (summary, holding) => {
      const quote = quotesByHoldingId.get(holding.id);
      const quantity = Number(holding.quantity ?? 0);
      const currentPrice = Number(holding.current_price ?? 0);
      const dailyChangePercent = Number(holding.daily_change_percent ?? 0);
      const currentValue = quantity * currentPrice;
      const previousValue = getPreviousValue({
        currentPrice,
        dailyChangePercent,
        previousClose: quote?.previousClose,
        quantity,
      });

      return {
        dailyChangeAmount: summary.dailyChangeAmount + currentValue - previousValue,
        previousValue: summary.previousValue + previousValue,
        totalValue: summary.totalValue + currentValue,
        unrealizedGainLoss:
          summary.unrealizedGainLoss +
          (currentPrice - Number(holding.average_cost ?? 0)) * quantity,
      };
    },
    {
      dailyChangeAmount: 0,
      previousValue: 0,
      totalValue: 0,
      unrealizedGainLoss: 0,
    }
  );
  const dailyChangeAmount = toMoney(totals.dailyChangeAmount);
  const dailyChangePercent =
    totals.previousValue > 0
      ? Number(((dailyChangeAmount / totals.previousValue) * 100).toFixed(4))
      : 0;
  const totalValue = toMoney(totals.totalValue);
  const refreshedPortfolio = {
    ...portfolio,
    daily_change_amount: dailyChangeAmount,
    daily_change_percent: dailyChangePercent,
    total_value: totalValue,
    unrealized_gain_loss: toMoney(totals.unrealizedGainLoss),
  };

  const holdingUpdateResults = await Promise.all(
    refreshedHoldings
      .filter((holding) => holding.quoteStatus === "fresh")
      .map((holding) =>
        supabase
          .from("holdings")
          .update({
            current_price: holding.current_price,
            daily_change_percent: holding.daily_change_percent,
            updated_at: new Date().toISOString(),
          })
          .eq("id", holding.id)
      )
  );
  const failedHoldingUpdate = holdingUpdateResults.find((result) => result.error);

  if (failedHoldingUpdate?.error) {
    throw new Error(failedHoldingUpdate.error.message);
  }

  await persistPortfolioRefresh({
    portfolio: refreshedPortfolio,
    supabase,
    userId,
  });

  await writePortfolioSnapshot(
    supabase,
    userId,
    Number(portfolio.cash_balance ?? 0),
    totalValue
  );

  logPortfolioRefresh({
    failedSymbols: refreshedHoldings
      .filter((holding) => holding.quoteStatus === "stale")
      .map(getHoldingSymbol)
      .filter(Boolean),
    holdingsCount: refreshedHoldings.length,
    refreshedSymbols: refreshedHoldings
      .filter((holding) => holding.quoteStatus === "fresh")
      .map(getHoldingSymbol)
      .filter(Boolean),
    totalValue,
  });

  return {
    holdings: refreshedHoldings.map(toAccountHolding),
    portfolio: refreshedPortfolio,
  };
}

function toAccountHolding(holding: RefreshedHolding): AccountHolding {
  return {
    average_cost: holding.average_cost,
    company_name: holding.company_name,
    current_price: holding.current_price,
    daily_change_percent: holding.daily_change_percent,
    id: holding.id,
    quantity: holding.quantity,
    symbol: holding.symbol,
  };
}

async function persistPortfolioRefresh({
  portfolio,
  supabase,
  userId,
}: {
  portfolio: AccountPortfolio;
  supabase: SupabaseClient;
  userId: string;
}) {
  const { error } = await supabase
    .from("portfolios")
    .update({
      daily_change_amount: toMoney(Number(portfolio.daily_change_amount ?? 0)),
      daily_change_percent: Number(
        Number(portfolio.daily_change_percent ?? 0).toFixed(4)
      ),
      total_value: toMoney(Number(portfolio.total_value ?? 0)),
      unrealized_gain_loss: toMoney(Number(portfolio.unrealized_gain_loss ?? 0)),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

function logPortfolioRefresh({
  failedSymbols,
  holdingsCount,
  refreshedSymbols,
  totalValue,
}: {
  failedSymbols: string[];
  holdingsCount: number;
  refreshedSymbols: string[];
  totalValue: number;
}) {
  // Adaptation point: replace this dashboard-open refresh with a cron/job queue
  // when quote refreshes should no longer happen during page render.
  console.info("[portfolio-refresh]", {
    failedSymbols,
    holdingsCount,
    refreshedSymbols,
    source: REFRESH_SOURCE,
    totalValue,
  });
}
