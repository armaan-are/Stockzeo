import { apiOk } from "@/lib/api/responses";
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

export const dynamic = "force-dynamic";

type TradeRequest = {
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

    if (!symbol || !side) {
      throw new Error("Provide a symbol and trade side.");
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
      throw new Error("Challenge is not available.");
    }

    const execution = await executeChallengeTrade({
      campusId: campus.campus?.id,
      challenge,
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
