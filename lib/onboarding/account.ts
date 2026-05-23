import { createClient } from "@/lib/supabase/server";
import { starterWatchlistSymbols } from "@/lib/onboarding/constants";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export async function ensureStarterWatchlist(
  supabase: SupabaseClient,
  userId: string
) {
  const { error } = await supabase.from("watchlist_items").upsert(
    starterWatchlistSymbols.map((symbol) => ({
      symbol,
      user_id: userId,
    })),
    {
      ignoreDuplicates: true,
      onConflict: "user_id,symbol",
    }
  );

  return error;
}

export async function markOnboardingCompleted(
  supabase: SupabaseClient,
  userId: string,
  startingCash?: number
) {
  const completedAt = new Date().toISOString();
  const cleanStartingCash =
    typeof startingCash === "number" && Number.isFinite(startingCash)
      ? Math.min(1000, Math.max(1, Number(startingCash.toFixed(2))))
      : null;

  const { data: profile, error: profileReadError } = await supabase
    .from("users")
    .select("has_completed_onboarding")
    .eq("auth_user_id", userId)
    .maybeSingle();

  if (profileReadError) {
    return profileReadError;
  }

  if (profile?.has_completed_onboarding === false && cleanStartingCash !== null) {
    const { error: portfolioError } = await supabase
      .from("portfolios")
      .update({
        cash_balance: cleanStartingCash,
        starting_balance: cleanStartingCash,
        total_value: cleanStartingCash,
        updated_at: completedAt,
      })
      .eq("user_id", userId);

    if (portfolioError) {
      return portfolioError;
    }

    const { error: historyError } = await supabase.from("portfolio_history").upsert(
      {
        cash_balance: cleanStartingCash,
        recorded_on: completedAt.slice(0, 10),
        total_value: cleanStartingCash,
        user_id: userId,
      },
      {
        onConflict: "user_id,recorded_on",
      }
    );

    if (historyError) {
      return historyError;
    }
  }

  const { error } = await supabase
    .from("users")
    .update({
      has_completed_onboarding: true,
      onboarding_completed_at: completedAt,
    })
    .eq("auth_user_id", userId);

  return error;
}
