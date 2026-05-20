import { apiError, apiOk } from "@/lib/api/responses";
import {
  executeChallengeTrade,
  getChallengeBySlug,
  getChallengeSnapshot,
} from "@/lib/challenges/account";
import { assertSameOrigin } from "@/lib/security/request";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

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
    assertSameOrigin(request);

    if (!hasSupabaseConfig()) {
      throw new Error("Add your Supabase URL and anon key to .env.local.");
    }

    const { slug } = await params;
    const body = (await request.json()) as TradeRequest;
    const symbol = getSymbol(body.symbol);
    const side = getSide(body.side);
    const orderMode = body.orderMode === "shares" ? "shares" : "dollars";

    if (!symbol || !side) {
      throw new Error("Provide a symbol and trade side.");
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return apiError("You must be signed in to trade challenges.", 401);
    }

    const challenge = await getChallengeBySlug(supabase, slug);

    if (!challenge || !challenge.is_active) {
      throw new Error("Challenge is not available.");
    }

    const execution = await executeChallengeTrade({
      challenge,
      dollarAmount: Number(body.dollarAmount),
      orderMode,
      quantity: Number(body.quantity),
      side,
      supabase,
      symbol,
      userId: user.id,
    });
    const snapshot = await getChallengeSnapshot({
      challenge,
      supabase,
      userId: user.id,
    });

    revalidatePath("/challenges");
    revalidatePath(`/challenges/${slug}`);

    return apiOk({ execution, snapshot });
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Unable to execute challenge trade.",
      400
    );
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
