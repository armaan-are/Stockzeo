import { apiOk } from "@/lib/api/responses";
import { requireSupabaseUser, routeError } from "@/lib/api/guards";
import { getLinkedAuthProviders } from "@/lib/auth/linked-providers";
import { getAccountSnapshot } from "@/lib/trading/account";
import { refreshPortfolioMarketSnapshot } from "@/lib/trading/portfolio-refresh";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const auth = await requireSupabaseUser(request, {
      limit: 60,
      scope: "mobile-account:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const [snapshot, profileResult, historyResult, friendshipsResult] =
      await Promise.all([
        getAccountSnapshot(supabase, user.id),
        supabase
          .from("users")
          .select('auth_user_id,email,"First Name","Last Name"')
          .eq("auth_user_id", user.id)
          .maybeSingle(),
        supabase
          .from("portfolio_history")
          .select("recorded_on,total_value,cash_balance,net_contributions")
          .eq("user_id", user.id)
          .order("recorded_on", { ascending: true }),
        supabase
          .from("friendships")
          .select("id,requester_id,addressee_id,status,created_at,updated_at")
          .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`),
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
      friendships: friendshipsResult.error ? [] : friendshipsResult.data ?? [],
      history: historyResult.data ?? [],
      profile: profileResult.data,
      user: {
        email: user.email,
        id: user.id,
        linkedAuthProviders: getLinkedAuthProviders(user),
      },
    });
  } catch (error) {
    return routeError(error, "Unable to load mobile account.", 400);
  }
}
