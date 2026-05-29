import { apiOk } from "@/lib/api/responses";
import { requireSupabaseUser, routeError } from "@/lib/api/guards";
import { getAccountSnapshot } from "@/lib/trading/account";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const auth = await requireSupabaseUser(request, {
      limit: 60,
      scope: "mobile-dashboard:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const [
      account,
      profileResult,
      historyResult,
      achievementsResult,
      challengeAccountsResult,
    ] = await Promise.all([
      getAccountSnapshot(supabase, user.id),
      supabase
        .from("users")
        .select('"First Name","Last Name",email,role,has_completed_onboarding')
        .eq("auth_user_id", user.id)
        .maybeSingle(),
      supabase
        .from("portfolio_history")
        .select("recorded_on,total_value,cash_balance")
        .eq("user_id", user.id)
        .order("recorded_on", { ascending: true })
        .limit(365),
      supabase
        .from("user_achievements")
        .select("achievement_id,achieved_at,achievements(id,name,description,icon,slug,display_order)")
        .eq("user_id", user.id)
        .order("achieved_at", { ascending: false })
        .limit(12),
      supabase
        .from("challenge_accounts")
        .select("id,challenge_id,cash_balance,total_value,realized_gain_loss,starting_cash,challenges(id,title,slug,icon_key,objective_amount)")
        .eq("user_id", user.id)
        .limit(12),
    ]);

    if (profileResult.error) throw new Error(profileResult.error.message);
    if (historyResult.error) throw new Error(historyResult.error.message);

    return apiOk({
      account,
      challengeAccounts: challengeAccountsResult.error
        ? []
        : challengeAccountsResult.data ?? [],
      history: historyResult.data ?? [],
      profile: profileResult.data,
      user: {
        email: user.email,
        id: user.id,
      },
      userAchievements: achievementsResult.error
        ? []
        : achievementsResult.data ?? [],
    });
  } catch (error) {
    return routeError(error, "Unable to load mobile dashboard.", 400);
  }
}
