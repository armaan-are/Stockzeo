import { apiOk } from "@/lib/api/responses";
import { requestError } from "@/lib/api/errors";
import { guardMutation, readJsonBody, requireSupabaseUser, routeError } from "@/lib/api/guards";
import {
  getAccountSnapshot,
  toMoney,
} from "@/lib/trading/account";
import { createServiceClient } from "@/lib/supabase/service";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";

async function getDepositAmount(request: Request) {
  const body = await readJsonBody<{ amount?: unknown; requestId?: unknown }>(request);
  return {
    amount: Number(body.amount),
    requestId: getRequestId(body.requestId),
  };
}

export async function POST(request: Request) {
  try {
    await guardMutation(request, { limit: 10, scope: "portfolio-deposit", windowMs: 60_000 });

    const deposit = await getDepositAmount(request);
    const amount = getCleanAmount(deposit.amount);

    if (amount <= 0) {
      throw requestError(
        "Virtual cash amount must be greater than $0.",
        400,
        "invalid_contribution_amount"
      );
    }

    if (amount > 1000000) {
      throw requestError(
        "Single virtual cash additions are capped at $1,000,000.",
        400,
        "contribution_amount_too_large"
      );
    }

    const auth = await requireSupabaseUser(request, {
      limit: 10,
      scope: "portfolio-deposit:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      throw new Error("You must be signed in to deposit funds.");
    }

    const { supabase, user } = auth;

    const { data, error } = await createServiceClient().rpc(
      "add_portfolio_contribution",
      {
        p_amount: amount,
        p_request_id: deposit.requestId,
        p_user_id: user.id,
      }
    );

    if (error) {
      if (error.message.includes("request id was already used")) {
        throw requestError(
          "This request id was already used for a different virtual cash amount.",
          409,
          "request_id_reused"
        );
      }

      if (error.message.includes("Invalid virtual cash contribution")) {
        throw requestError(
          "The virtual cash addition is invalid.",
          400,
          "invalid_contribution"
        );
      }

      throw new Error(error.message);
    }

    const result = (data ?? {}) as {
      amount?: number;
      contribution_id?: number;
      replayed?: boolean;
      request_id?: string;
    };
    revalidatePath("/dashboard");
    revalidatePath("/trade");

    return apiOk({
      account: await getAccountSnapshot(supabase, user.id),
      contribution: {
        amount: Number(result.amount ?? amount),
        id: Number(result.contribution_id ?? 0),
        replayed: Boolean(result.replayed),
        requestId: result.request_id ?? deposit.requestId,
      },
      message: `Added ${amount.toLocaleString("en-US", {
        currency: "USD",
        style: "currency",
      })} in virtual cash.`,
    });
  } catch (error) {
    return routeError(error, "Unable to deposit funds.", 400);
  }
}

function getCleanAmount(amount: number) {
  if (!Number.isFinite(amount)) {
    return 0;
  }

  return toMoney(amount);
}

function getRequestId(value: unknown) {
  if (value === undefined || value === null || value === "") {
    return randomUUID();
  }

  if (typeof value !== "string") {
    throw requestError(
      "Request id must be a string.",
      400,
      "invalid_request_id"
    );
  }

  const id = value.trim();

  if (id.length < 8 || id.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(id)) {
    throw requestError("Request id is invalid.", 400, "invalid_request_id");
  }

  return id;
}
