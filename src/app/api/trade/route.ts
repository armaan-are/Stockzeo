import { apiOk } from "@/lib/api/responses";
import { requestError } from "@/lib/api/errors";
import { guardMutation, readJsonBody, requireSupabaseUser, routeError } from "@/lib/api/guards";
import { awardAchievement, evaluatePortfolioAchievements } from "@/lib/achievements/engine";
import { getStockQuote, getCompanyProfile } from "@/lib/market/finnhub";
import { createServiceClient } from "@/lib/supabase/service";
import { getAccountSnapshot, toMoney, toPrice } from "@/lib/trading/account";
import { DEFAULT_STARTING_CASH } from "@/lib/trading/constants";
import { revalidatePath } from "next/cache";
import { createHash, randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";

type TradeSide = "buy" | "sell";

type TradeRequest = {
  clientOrderId?: unknown;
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
    const clientOrderId = getClientOrderId(body.clientOrderId);
    const requestedAmount =
      orderMode === "dollars"
        ? getDollarAmount(body.dollarAmount)
        : getQuantity(body.quantity);

    if (!symbol || !side || requestedAmount <= 0) {
      throw requestError(
        "Provide a symbol, trade side, and order amount.",
        400,
        "invalid_order"
      );
    }

    const requestFingerprint = createHash("sha256")
      .update(`${symbol}|${side}|${orderMode}|${requestedAmount}`)
      .digest("hex");

    const auth = await requireSupabaseUser(request, {
      limit: 25,
      scope: "trade:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const service = createServiceClient();
    const { data: existingTrade, error: existingTradeError } = await service
      .from("trades")
      .select(
        "id,client_order_id,request_fingerprint,symbol,side,quantity,price,total_amount"
      )
      .eq("user_id", user.id)
      .eq("client_order_id", clientOrderId)
      .maybeSingle();

    if (existingTradeError) {
      throw new Error(existingTradeError.message);
    }

    if (existingTrade) {
      if (existingTrade.request_fingerprint !== requestFingerprint) {
        throw requestError(
          "This client order id was already used for a different order.",
          409,
          "client_order_id_reused"
        );
      }

      return apiOk({
        account: await getAccountSnapshot(supabase, user.id),
        execution: {
          clientOrderId: existingTrade.client_order_id ?? clientOrderId,
          id: Number(existingTrade.id),
          price: Number(existingTrade.price),
          quantity: Number(existingTrade.quantity),
          replayed: true,
          side: existingTrade.side as TradeSide,
          symbol: existingTrade.symbol ?? symbol,
          totalAmount: Number(existingTrade.total_amount),
        },
      });
    }

    const [quote, profileResult] = await Promise.all([
      getStockQuote(symbol),
      getCompanyProfile(symbol).then(
        (profile) => ({ profile }),
        () => ({ profile: null })
      ),
    ]);
    const profile = profileResult.profile;
    const price = toPrice(quote.currentPrice);

    if (price <= 0) {
      throw new Error("Current market price is unavailable.");
    }

    const quantity =
      orderMode === "dollars"
        ? getQuantity(requestedAmount / price)
        : requestedAmount;
    const totalAmount = toMoney(quantity * price);

    if (quantity <= 0) {
      throw requestError(
        "Provide shares or a dollar amount greater than 0.",
        400,
        "invalid_order_amount"
      );
    }

    const { data: tradeResult, error: tradeError } = await service.rpc(
      "execute_portfolio_market_trade",
      {
        p_company_name: profile?.name ?? symbol,
        p_daily_change_percent: Number(quote.changePercent.toFixed(4)),
        p_client_order_id: clientOrderId,
        p_price: price,
        p_quantity: quantity,
        p_request_fingerprint: requestFingerprint,
        p_side: side,
        p_symbol: symbol,
        p_user_id: user.id,
      }
    );

    if (tradeError) {
      throwTradeRpcError(tradeError.message);
    }

    const executionResult = (tradeResult ?? {}) as {
      client_order_id?: string;
      price?: number;
      quantity?: number;
      realized_delta?: number;
      replayed?: boolean;
      side?: TradeSide;
      symbol?: string;
      total_amount?: number;
      trade_id?: number;
    };
    const realizedDelta = Number(executionResult.realized_delta ?? 0);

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
      Number(account.portfolio?.starting_balance ?? DEFAULT_STARTING_CASH)
    );
    revalidatePath("/dashboard");
    revalidatePath("/trade");
    revalidatePath(`/trade/${symbol}`);

    return apiOk({
      account,
      execution: {
        clientOrderId: executionResult.client_order_id ?? clientOrderId,
        id: Number(executionResult.trade_id ?? 0),
        price: Number(executionResult.price ?? price),
        quantity: Number(executionResult.quantity ?? quantity),
        replayed: Boolean(executionResult.replayed),
        side: executionResult.side ?? side,
        symbol: executionResult.symbol ?? symbol,
        totalAmount: Number(executionResult.total_amount ?? totalAmount),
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

function getDollarAmount(amount: unknown) {
  const value = Number(amount);

  if (!Number.isFinite(value) || value <= 0 || value > 1000000) {
    return 0;
  }

  return toMoney(value);
}

function getClientOrderId(value: unknown) {
  if (value === undefined || value === null || value === "") {
    return randomUUID();
  }

  if (typeof value !== "string") {
    throw requestError(
      "Client order id must be a string.",
      400,
      "invalid_client_order_id"
    );
  }

  const id = value.trim();

  if (id.length < 8 || id.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(id)) {
    throw requestError(
      "Client order id is invalid.",
      400,
      "invalid_client_order_id"
    );
  }

  return id;
}

function getTradeSide(side: unknown): TradeSide | null {
  return side === "buy" || side === "sell" ? side : null;
}

function getOrderMode(orderMode: unknown): "shares" | "dollars" {
  return orderMode === "dollars" ? "dollars" : "shares";
}

function throwTradeRpcError(message: string): never {
  if (message.includes("Insufficient funds")) {
    throw requestError(
      "Insufficient funds for this order.",
      409,
      "insufficient_funds"
    );
  }

  if (
    message.includes("Insufficient share ownership") ||
    message.includes("No holding exists")
  ) {
    throw requestError(
      "Insufficient share ownership for this sale.",
      409,
      "insufficient_shares"
    );
  }

  if (message.includes("client order id was already used")) {
    throw requestError(
      "This client order id was already used for a different order.",
      409,
      "client_order_id_reused"
    );
  }

  if (message.includes("Invalid market order")) {
    throw requestError("This market order is invalid.", 400, "invalid_order");
  }

  throw new Error(message);
}
