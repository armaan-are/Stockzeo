import { getStockQuote } from "@/lib/market/finnhub";
import { toPrice } from "@/lib/trading/account";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveChallengeRound, settleChallengeAccount } from "./account";
import type { ChallengeAccount, ChallengeDefinition, ChallengeRound } from "./types";

export async function settleExpiredCompetitionRounds(service: SupabaseClient) {
  const { data: roundRows, error } = await service
    .from("challenge_rounds")
    .select("id,challenge_id,campus_id,starts_at,ends_at,status,benchmark_start_price,benchmark_end_price")
    .eq("status", "active")
    .lte("ends_at", new Date().toISOString());
  if (error) throw new Error(error.message);

  let settled = 0;
  for (const round of (roundRows ?? []) as ChallengeRound[]) {
    const { data: claim } = await service
      .from("challenge_rounds")
      .update({ status: "settling" })
      .eq("id", round.id)
      .eq("status", "active")
      .select("id");

    if (!claim?.length) {
      continue;
    }

    try {
      const [
        { data: challengeRow, error: challengeError },
        { data: accountRows, error: accountError },
      ] = await Promise.all([
        service
          .from("challenge_definitions")
          .select("id,slug,title,subtitle,description,starting_cash,starts_at,ends_at,is_active,created_at,kind,scope,cadence,scoring_mode,rules,allowed_symbols,achievement_slug")
          .eq("id", round.challenge_id)
          .single(),
        service
          .from("challenge_accounts")
          .select("id,challenge_id,round_id,user_id,cash_balance,starting_cash,total_value,realized_gain_loss,unrealized_gain_loss,created_at,updated_at")
          .eq("round_id", round.id),
      ]);
      if (challengeError || accountError) {
        throw new Error(challengeError?.message || accountError?.message);
      }
      const challenge = challengeRow as ChallengeDefinition;
      for (const account of (accountRows ?? []) as ChallengeAccount[]) {
        await settleChallengeAccount({ account, challenge, round, service });
      }
      const benchmarkEnd =
        challenge.scoring_mode === "benchmark_spy"
          ? toPrice((await getStockQuote("SPY")).currentPrice)
          : null;
      const { error: settleError } = await service
        .from("challenge_rounds")
        .update({
          benchmark_end_price: benchmarkEnd,
          settled_at: new Date().toISOString(),
          status: "settled",
        })
        .eq("id", round.id)
        .eq("status", "settling");
      if (settleError) throw new Error(settleError.message);
      await resolveChallengeRound({
        campusId: round.campus_id,
        challenge,
        service,
      });
      settled += 1;
    } catch (settleError) {
      await service
        .from("challenge_rounds")
        .update({ status: "active" })
        .eq("id", round.id)
        .eq("status", "settling");
      throw settleError;
    }
  }
  return settled;
}
