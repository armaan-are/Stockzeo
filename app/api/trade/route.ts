import { apiOk } from "@/lib/api/responses";
import { guardMutation, readJsonBody, requireSupabaseUser, routeError } from "@/lib/api/guards";
import { awardAchievement, evaluatePortfolioAchievements } from "@/lib/achievements/engine";
import { getStockQuote, getCompanyProfile } from "@/lib/market/finnhub";
import { createClient } from "@/lib/supabase/server";
import {
  AccountHolding,
  getAccountSnapshot,
  toMoney,
  toPrice,
  writePortfolioSnapshot,
} from "@/lib/trading/account";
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
    guardMutation(request, { limit: 30, scope: "trade", windowMs: 60_000 });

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

    const [quote, profileResult] = await Promise.all([
      getStockQuote(symbol),
      getCompanyProfile(symbol).then(
        (profile) => ({ profile }),
        () => ({ profile: null })
      ),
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

    const account = await getAccountSnapshot(supabase, user.id);
    const portfolio = account.portfolio;
    const cashBalance = Number(portfolio?.cash_balance ?? 0);
    const realizedGainLoss = Number(portfolio?.realized_gain_loss ?? 0);
    const existingHolding = account.holdings.find(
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

    if (side === "buy") {
      await upsertBoughtHolding({
        dailyChangePercent: quote.changePercent,
        existingHolding,
        price,
        profileName: profile?.name,
        quantity,
        supabase,
        symbol,
        userId: user.id,
      });
    } else {
      await reduceSoldHolding({
        dailyChangePercent: quote.changePercent,
        existingHolding,
        price,
        quantity,
        supabase,
      });
    }

    const realizedDelta =
      side === "sell"
        ? toMoney((price - Number(existingHolding?.average_cost ?? price)) * quantity)
        : 0;
    const updatedCash =
      side === "buy"
        ? toMoney(cashBalance - totalAmount)
        : toMoney(cashBalance + totalAmount);

    const { error: tradeError } = await supabase.from("trades").insert({
      user_id: user.id,
      price,
      quantity,
      side,
      symbol,
      total_amount: totalAmount,
    });

    if (tradeError) {
      throw new Error(tradeError.message);
    }

    const holdingsAfterTrade = (await getAccountSnapshot(supabase, user.id))
      .holdings;
    const holdingsValue = holdingsAfterTrade.reduce(
      (total, holding) =>
        total +
        Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0),
      0
    );
    const portfolioValue = toMoney(holdingsValue);
    const unrealizedGainLoss = toMoney(
      holdingsAfterTrade.reduce(
        (total, holding) =>
          total +
          (Number(holding.current_price ?? 0) -
            Number(holding.average_cost ?? 0)) *
            Number(holding.quantity ?? 0),
        0
      )
    );

    const { error: portfolioError } = await supabase
      .from("portfolios")
      .update({
        cash_balance: updatedCash,
        realized_gain_loss: toMoney(realizedGainLoss + realizedDelta),
        total_value: portfolioValue,
        unrealized_gain_loss: unrealizedGainLoss,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);

    if (portfolioError) {
      throw new Error(portfolioError.message);
    }

    await writePortfolioSnapshot(supabase, user.id, updatedCash, portfolioValue);
    await awardAchievement(supabase, user.id, "first-trade");

    if (side === "sell" && realizedDelta > 0) {
      await awardAchievement(supabase, user.id, "green-ledger");
    }

    await evaluatePortfolioAchievements(
      supabase,
      user.id,
      updatedCash + portfolioValue,
      Number(portfolio?.starting_balance ?? 100000)
    );
    revalidatePath("/dashboard");
    revalidatePath("/trade");
    revalidatePath(`/trade/${symbol}`);

    return apiOk({
      account: await getAccountSnapshot(supabase, user.id),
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

async function upsertBoughtHolding({
  dailyChangePercent,
  existingHolding,
  price,
  profileName,
  quantity,
  supabase,
  symbol,
  userId,
}: {
  dailyChangePercent: number;
  existingHolding?: AccountHolding;
  price: number;
  profileName?: string;
  quantity: number;
  supabase: Awaited<ReturnType<typeof createClient>>;
  symbol: string;
  userId: string;
}) {
  const existingQuantity = Number(existingHolding?.quantity ?? 0);
  const existingAverage = Number(existingHolding?.average_cost ?? 0);
  const nextQuantity = Number((existingQuantity + quantity).toFixed(6));
  const averageCost = toPrice(
    existingQuantity > 0
      ? (existingQuantity * existingAverage + quantity * price) / nextQuantity
      : price
  );

  if (existingHolding) {
    const { error } = await supabase
      .from("holdings")
      .update({
        average_cost: averageCost,
        company_name: profileName || existingHolding.company_name,
        current_price: price,
        daily_change_percent: dailyChangePercent,
        quantity: nextQuantity,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingHolding.id);

    if (error) {
      throw new Error(error.message);
    }

    return;
  }

  const { error } = await supabase.from("holdings").insert({
    user_id: userId,
    average_cost: averageCost,
    company_name: profileName || symbol,
    current_price: price,
    daily_change_percent: dailyChangePercent,
    quantity: nextQuantity,
    symbol,
  });

  if (error) {
    throw new Error(error.message);
  }
}

async function reduceSoldHolding({
  dailyChangePercent,
  existingHolding,
  price,
  quantity,
  supabase,
}: {
  dailyChangePercent: number;
  existingHolding?: AccountHolding;
  price: number;
  quantity: number;
  supabase: Awaited<ReturnType<typeof createClient>>;
}) {
  if (!existingHolding) {
    throw new Error("No holding exists for this symbol.");
  }

  const nextQuantity = Number(
    (Number(existingHolding.quantity ?? 0) - quantity).toFixed(6)
  );

  if (nextQuantity <= 0) {
    const { error } = await supabase
      .from("holdings")
      .delete()
      .eq("id", existingHolding.id);

    if (error) {
      throw new Error(error.message);
    }

    return;
  }

  const { error } = await supabase
    .from("holdings")
    .update({
      current_price: price,
      daily_change_percent: dailyChangePercent,
      quantity: nextQuantity,
      updated_at: new Date().toISOString(),
    })
    .eq("id", existingHolding.id);

  if (error) {
    throw new Error(error.message);
  }
}
