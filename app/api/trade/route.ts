import { apiOk } from "@/lib/api/responses";
import { guardMutation, readJsonBody, requireSupabaseUser, routeError } from "@/lib/api/guards";
import { awardAchievement, evaluatePortfolioAchievements } from "@/lib/achievements/engine";
import { getStockQuote, getCompanyProfile } from "@/lib/market/finnhub";
import { createServiceClient } from "@/lib/supabase/service";
import { getAccountSnapshot, toMoney, toPrice } from "@/lib/trading/account";
import { DEFAULT_STARTING_CASH } from "@/lib/trading/constants";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

type TradeSide = "buy" | "sell";

type TradeRequest = {
  dollarAmount?: unknown;
  orderMode?: unknown;
  quantity?: unknown;
  side?: unknown;
  symbol?: unknown;
};

export async function POST(request: Request) {
  try {
    await guardMutation(request, { limit: 30, scope: "trade", windowMs: 60_000 });

    const body = await readJsonBody<TradeRequest>(request);
    const symbol = getSymbol(body.symbol);
    const side = getTradeSide(body.side);
    const orderMode = getOrderMode(body.orderMode);

    if (!symbol || !side) {
      throw new Error("Provide a symbol and trade side.");
    }

    const auth = await requireSupabaseUser(request, {
      limit: 25,
      scope: "trade:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;

    const [quote, profileResult, accountBeforeTrade] = await Promise.all([
      getStockQuote(symbol),
      getCompanyProfile(symbol).then(
        (profile) => ({ profile }),
        () => ({ profile: null })
      ),
      getAccountSnapshot(supabase, user.id),
    ]);
    const profile = profileResult.profile;
    const price = toPrice(quote.currentPrice);
    const quantity =
      orderMode === "dollars"
        ? getQuantity(Number(body.dollarAmount) / price)
        : getQuantity(body.quantity);
    const totalAmount = toMoney(quantity * price);

    if (price <= 0) {
      throw new Error("Current market price is unavailable.");
    }

    if (quantity <= 0) {
      throw new Error("Provide shares or a dollar amount greater than 0.");
    }

    const portfolio = accountBeforeTrade.portfolio;
    const cashBalance = Number(portfolio?.cash_balance ?? 0);
    const existingHolding = accountBeforeTrade.holdings.find(
      (holding) => holding.symbol?.toUpperCase() === symbol
    );

    if (side === "buy" && cashBalance < totalAmount) {
      throw new Error("Insufficient funds for this order.");
    }

    if (
      side === "sell" &&
      Number(existingHolding?.quantity ?? 0) < quantity
    ) {
      throw new Error("Insufficient share ownership for this sale.");
    }

    const service = createServiceClient();
    const { data: tradeResult, error: tradeError } = await service.rpc(
      "execute_portfolio_market_trade",
      {
        p_company_name: profile?.name ?? symbol,
        p_daily_change_percent: Number(quote.changePercent.toFixed(4)),
        p_price: price,
        p_quantity: quantity,
        p_side: side,
        p_symbol: symbol,
        p_total_amount: totalAmount,
        p_user_id: user.id,
      }
    );

    if (tradeError) {
      throw new Error(tradeError.message);
    }

    const realizedDelta = Number(
      (tradeResult as { realized_delta?: number } | null)?.realized_delta ?? 0
    );

    await awardAchievement(supabase, user.id, "first-trade");

    if (side === "sell" && realizedDelta > 0) {
      await awardAchievement(supabase, user.id, "green-ledger");
    }

    const account = await getAccountSnapshot(supabase, user.id);
    const updatedCash = Number(account.portfolio?.cash_balance ?? 0);
    const portfolioValue = Number(account.portfolio?.total_value ?? 0);

    await evaluatePortfolioAchievements(
      supabase,
      user.id,
      updatedCash + portfolioValue,
      Number(portfolio?.starting_balance ?? DEFAULT_STARTING_CASH)
    );
    revalidatePath("/dashboard");
    revalidatePath("/trade");
    revalidatePath(`/trade/${symbol}`);

    return apiOk({
      account,
      execution: {
        price,
        quantity,
        side,
        symbol,
        totalAmount,
      },
    });
  } catch (error) {
    return routeError(error, "Unable to execute trade.", 400);
  }
}

function getSymbol(symbol: unknown) {
  return typeof symbol === "string"
    ? symbol.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, "")
    : "";
}

function getQuantity(quantity: unknown) {
  const value = Number(quantity);

  if (!Number.isFinite(value) || value <= 0 || value > 1000000) {
    return 0;
  }

  return Number(value.toFixed(6));
}

function getTradeSide(side: unknown): TradeSide | null {
  return side === "buy" || side === "sell" ? side : null;
}

function getOrderMode(orderMode: unknown): "shares" | "dollars" {
  return orderMode === "dollars" ? "dollars" : "shares";
}
