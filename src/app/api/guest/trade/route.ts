import { requestError } from "@/lib/api/errors";
import { guardMutation, readJsonBody, routeError } from "@/lib/api/guards";
import { apiOk } from "@/lib/api/responses";
import {
  createGuestPortfolio,
  executeGuestMarketOrder,
  getGuestOrderReplay,
} from "@/lib/guest/portfolio";
import {
  signGuestPortfolio,
  verifyGuestPortfolioToken,
} from "@/lib/guest/signing";
import { getCompanyProfile, getStockQuote } from "@/lib/market/finnhub";
import { normalizeMarketSymbol } from "@/lib/market/request";

export const dynamic = "force-dynamic";

type GuestTradeRequest = {
  clientOrderId?: unknown;
  dollarAmount?: unknown;
  guestId?: unknown;
  orderMode?: unknown;
  quantity?: unknown;
  side?: unknown;
  signedState?: unknown;
  symbol?: unknown;
};

export async function POST(request: Request) {
  try {
    await guardMutation(request, {
      limit: 20,
      scope: "guest-trade",
      windowMs: 60_000,
    });
    const body = await readJsonBody<GuestTradeRequest>(request, {
      maxBytes: 128_000,
    });
    const guestId = getGuestId(body.guestId);
    const signedState = getSignedState(body.signedState);
    const symbol = normalizeMarketSymbol(
      typeof body.symbol === "string" ? body.symbol : null
    );
    const side = body.side === "buy" || body.side === "sell" ? body.side : null;
    const orderMode = body.orderMode === "dollars" ? "dollars" : "shares";
    const requestedAmount = Number(
      orderMode === "dollars" ? body.dollarAmount : body.quantity
    );
    const clientOrderId = getClientOrderId(body.clientOrderId);

    if (!guestId || !symbol || !side || !Number.isFinite(requestedAmount)) {
      throw requestError(
        "Provide a valid guest id, symbol, side, and order amount.",
        400,
        "invalid_guest_order"
      );
    }

    let state;

    if (signedState) {
      try {
        state = verifyGuestPortfolioToken(signedState);
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.startsWith("GUEST_STATE_SIGNING_SECRET")
        ) {
          throw error;
        }

        throw requestError(
          "This guest portfolio could not be verified. Reset it before trading again.",
          409,
          "invalid_guest_state"
        );
      }

      if (state.guestId !== guestId) {
        throw requestError(
          "This guest portfolio belongs to another browser profile.",
          409,
          "guest_id_mismatch"
        );
      }
    } else {
      state = createGuestPortfolio(guestId);
    }

    const order = {
      clientOrderId,
      companyName: symbol,
      dailyChangePercent: 0,
      orderMode,
      requestedAmount,
      side,
      symbol,
    } as const;
    const replay = getGuestOrderReplay(state, order);

    if (replay) {
      return apiOk({
        execution: replay,
        signedState: signGuestPortfolio(state),
        state,
      });
    }

    const [quote, profileResult] = await Promise.all([
      getStockQuote(symbol),
      getCompanyProfile(symbol).then(
        (profile) => ({ profile }),
        () => ({ profile: null })
      ),
    ]);

    let result;

    try {
      result = executeGuestMarketOrder(
        state,
        {
          ...order,
          companyName: profileResult.profile?.name ?? symbol,
          dailyChangePercent: quote.changePercent,
        },
        { price: quote.currentPrice, symbol }
      );
    } catch (error) {
      throw requestError(
        error instanceof Error ? error.message : "The guest order is invalid.",
        error instanceof Error && error.message.startsWith("Insufficient") ? 409 : 400,
        "guest_trade_rejected"
      );
    }

    return apiOk({
      execution: result.execution,
      signedState: signGuestPortfolio(result.state),
      state: result.state,
    });
  } catch (error) {
    return routeError(error, "Unable to execute this guest trade.", 503);
  }
}

function getGuestId(value: unknown) {
  if (typeof value !== "string") return "";
  const id = value.trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    id
  )
    ? id
    : "";
}

function getSignedState(value: unknown) {
  if (value === undefined || value === null || value === "") return "";

  if (typeof value !== "string" || value.length > 96_000) {
    throw requestError("Guest portfolio token is invalid.", 400, "invalid_guest_state");
  }

  return value;
}

function getClientOrderId(value: unknown) {
  if (typeof value !== "string") {
    throw requestError("Client order id is required.", 400, "invalid_client_order_id");
  }

  const id = value.trim();

  if (!/^[A-Za-z0-9._:-]{8,128}$/.test(id)) {
    throw requestError("Client order id is invalid.", 400, "invalid_client_order_id");
  }

  return id;
}
