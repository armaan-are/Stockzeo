import { requestError } from "@/lib/api/errors";
import {
  guardMutation,
  readJsonBody,
  requireRegisteredUser,
  routeError,
} from "@/lib/api/guards";
import { apiOk } from "@/lib/api/responses";
import { verifyGuestPortfolioToken } from "@/lib/guest/signing";
import { createServiceClient } from "@/lib/supabase/service";
import { getAccountSnapshot } from "@/lib/trading/account";
import { revalidatePath } from "next/cache";
import { createHash } from "node:crypto";

export const dynamic = "force-dynamic";

type ImportRequest = {
  signedState?: unknown;
};

export async function POST(request: Request) {
  try {
    await guardMutation(request, {
      limit: 6,
      scope: "guest-import",
      windowMs: 15 * 60_000,
    });
    const auth = await requireRegisteredUser(request, {
      limit: 3,
      scope: "guest-import:user",
      windowMs: 15 * 60_000,
    });

    if (auth.response || !auth.user) return auth.response;

    const body = await readJsonBody<ImportRequest>(request, { maxBytes: 100_000 });

    if (typeof body.signedState !== "string" || !body.signedState) {
      throw requestError(
        "A verified guest portfolio is required.",
        400,
        "missing_guest_state"
      );
    }

    let state;

    try {
      state = verifyGuestPortfolioToken(body.signedState);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.startsWith("GUEST_STATE_SIGNING_SECRET")
      ) {
        throw error;
      }

      throw requestError(
        "This guest portfolio could not be verified and was not imported.",
        409,
        "invalid_guest_state"
      );
    }

    if (!state.trades.length) {
      throw requestError(
        "Make at least one guest trade before importing a portfolio.",
        400,
        "empty_guest_portfolio"
      );
    }

    const stateHash = createHash("sha256")
      .update(body.signedState)
      .digest("hex");
    const service = createServiceClient();
    const { data, error } = await service.rpc("import_guest_portfolio", {
      p_cash_balance: state.cashBalance,
      p_guest_id: state.guestId,
      p_holdings: state.holdings.map((holding) => ({
        average_cost: holding.averageCost,
        company_name: holding.companyName,
        current_price: holding.currentPrice,
        daily_change_percent: holding.dailyChangePercent,
        quantity: holding.quantity,
        symbol: holding.symbol,
      })),
      p_history: state.history.map((point) => ({
        cash_balance: point.cashBalance,
        recorded_on: point.recordedOn,
        total_value: point.totalValue,
      })),
      p_realized_gain_loss: state.realizedGainLoss,
      p_state_hash: stateHash,
      p_trades: state.trades.map((trade) => ({
        client_order_id: trade.clientOrderId,
        created_at: trade.createdAt,
        price: trade.price,
        quantity: trade.quantity,
        side: trade.side,
        symbol: trade.symbol,
        total_amount: trade.totalAmount,
      })),
      p_user_id: auth.user.id,
    });

    if (error) {
      if (error.message.includes("untouched starter account")) {
        throw requestError(
          "This account already has portfolio activity, so the guest portfolio was not imported.",
          409,
          "account_not_empty"
        );
      }

      if (error.message.includes("already imported")) {
        throw requestError(
          "This guest portfolio or account has already been imported.",
          409,
          "guest_already_imported"
        );
      }

      throw new Error(error.message);
    }

    revalidatePath("/");
    revalidatePath("/dashboard");
    revalidatePath("/trade");

    return apiOk({
      account: await getAccountSnapshot(auth.supabase, auth.user.id),
      import: data,
    });
  } catch (error) {
    return routeError(error, "Unable to import this guest portfolio.", 503);
  }
}
