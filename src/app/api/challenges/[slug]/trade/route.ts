import { apiOk } from "@/lib/api/responses";
import { requestError } from "@/lib/api/errors";
import { awardAchievement } from "@/lib/achievements/engine";
import { ensurePrimaryCampusMembership, getCampusStatus } from "@/lib/campus/account";
import {
  guardMutation,
  readJsonBody,
  requireRegisteredUser,
  routeError,
} from "@/lib/api/guards";
import {
  executeChallengeTrade,
  getChallengeBySlug,
  getChallengeSnapshot,
} from "@/lib/challenges/account";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/service";
import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";

type TradeRequest = {
  clientOrderId?: unknown;
  dollarAmount?: unknown;
  orderMode?: unknown;
  quantity?: unknown;
  side?: unknown;
  symbol?: unknown;
};

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await guardMutation(request, {
      limit: 30,
      scope: "challenge-trade",
      windowMs: 60_000,
    });

    const { slug } = await params;
    const body = await readJsonBody<TradeRequest>(request);
    const symbol = getSymbol(body.symbol);
    const side = getSide(body.side);
    const orderMode = body.orderMode === "shares" ? "shares" : "dollars";
    const clientOrderId = getClientOrderId(body.clientOrderId);

    if (!symbol || !side) {
      throw requestError(
        "Provide a symbol and trade side.",
        400,
        "invalid_order"
      );
    }

    const auth = await requireRegisteredUser(request, {
      limit: 25,
      scope: "challenge-trade:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const service = createServiceClient();
    await ensurePrimaryCampusMembership(service, user);
    const campus = await getCampusStatus(service, user);

    const challenge = await getChallengeBySlug(service, slug, campus.campus?.id);

    if (!challenge || !challenge.is_active) {
      throw requestError(
        "Challenge is not available.",
        404,
        "challenge_not_found"
      );
    }

    const execution = await executeChallengeTrade({
      campusId: campus.campus?.id,
      challenge,
      clientOrderId,
      dollarAmount: Number(body.dollarAmount),
      orderMode,
      quantity: Number(body.quantity),
      side,
      service,
      symbol,
      userId: user.id,
    });
    const snapshot = await getChallengeSnapshot({
      campusId: campus.campus?.id,
      challenge,
      service,
      session: supabase,
      userId: user.id,
    });

    await awardAchievement(service, user.id, "challenge-trader");

    revalidatePath("/challenges");
    revalidatePath(`/challenges/${slug}`);

    return apiOk({ execution, snapshot });
  } catch (error) {
    return routeError(error, "Unable to execute challenge trade.", 400);
  }
}

function getSymbol(symbol: unknown) {
  return typeof symbol === "string"
    ? symbol.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, "")
    : "";
}

function getSide(side: unknown) {
  return side === "buy" || side === "sell" ? side : null;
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
