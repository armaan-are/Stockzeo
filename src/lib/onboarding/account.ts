import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { MAX_ONBOARDING_STARTING_CASH } from "@/lib/trading/constants";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export async function markOnboardingCompleted(
  supabase: SupabaseClient,
  userId: string,
  startingCash?: number
) {
  const cleanStartingCash =
    typeof startingCash === "number" && Number.isFinite(startingCash)
      ? Math.min(
          MAX_ONBOARDING_STARTING_CASH,
          Math.max(1, Number(startingCash.toFixed(2)))
        )
      : null;

  // Keep the authenticated client argument in the contract so callers must
  // first resolve the signed-in user. Financial/profile state is committed by
  // one service-only database transaction.
  void supabase;
  const { error } = await createServiceClient().rpc(
    "complete_portfolio_onboarding",
    {
      p_starting_cash: cleanStartingCash ?? 1000,
      p_user_id: userId,
    }
  );

  return error;
}
