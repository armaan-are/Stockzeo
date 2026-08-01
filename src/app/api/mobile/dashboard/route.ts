import { apiOk } from "@/lib/api/responses";
import { requireSupabaseUser, routeError } from "@/lib/api/guards";
import { isAnonymousUser } from "@/lib/auth/guest";
import { getDailyMarketSnapshot } from "@/lib/market/daily-snapshot";
import { getAccountSnapshot } from "@/lib/trading/account";
import { refreshPortfolioMarketSnapshot } from "@/lib/trading/portfolio-refresh";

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
      snapshot,
      profileResult,
      historyResult,
      achievementDefinitionsResult,
      userAchievementsResult,
      challengeAccountsResult,
      challengeRanksResult,
      dailyMarketSnapshot,
    ] = await Promise.all([
      getAccountSnapshot(supabase, user.id),
      supabase
        .from("users")
        .select('"First Name","Last Name",email,role,has_completed_onboarding')
        .eq("auth_user_id", user.id)
        .maybeSingle(),
      supabase
        .from("portfolio_history")
        .select("recorded_on,total_value,cash_balance,net_contributions")
        .eq("user_id", user.id)
        .order("recorded_on", { ascending: true })
        .limit(365),
      supabase
        .from("achievements")
        .select("id,slug,name,description,icon,display_order")
        .order("display_order", { ascending: true })
        .limit(4),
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
      supabase
        .from("challenge_leaderboard_cache")
        .select("challenge_id,rank")
        .eq("user_id", user.id),
      getDailyMarketSnapshot().catch(() => null),
    ]);

    if (profileResult.error) throw new Error(profileResult.error.message);
    if (historyResult.error) throw new Error(historyResult.error.message);

    const refreshedSnapshot = await refreshPortfolioMarketSnapshot({
      holdings: snapshot.holdings,
      portfolio: snapshot.portfolio,
      supabase,
      userId: user.id,
    });
    const account = {
      ...snapshot,
      holdings: refreshedSnapshot.holdings,
      portfolio: refreshedSnapshot.portfolio,
    };

    return apiOk({
      account,
      achievements: achievementDefinitionsResult.error
        ? []
        : achievementDefinitionsResult.data ?? [],
      challengeAccounts: challengeAccountsResult.error
        ? []
        : challengeAccountsResult.data ?? [],
      challengeRanks: challengeRanksResult.error ? [] : challengeRanksResult.data ?? [],
      dashboardMovers: [...(dailyMarketSnapshot?.stocks ?? [])]
        .sort((left, right) => right.changePercent - left.changePercent)
        .slice(0, 3),
      history: historyResult.data ?? [],
      profile: profileResult.data,
      user: {
        email: user.email,
        id: user.id,
        isAnonymous: isAnonymousUser(user),
      },
      userAchievements: userAchievementsResult.error
        ? []
        : userAchievementsResult.data ?? [],
    });
  } catch (error) {
    return routeError(error, "Unable to load mobile dashboard.", 400);
  }
}
