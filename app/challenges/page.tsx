import AppSidebar from "@/components/app-sidebar";
import { AppContent } from "@/components/content-container";
import { logout } from "@/app/auth/actions";
import ChallengeSearchBar from "@/app/challenges/challenge-search-bar";
import ChallengesDashboard from "@/app/challenges/challenges-dashboard";
import { formatDisplayName } from "@/lib/challenges/account";
import type {
  ChallengeAccount,
  ChallengeDefinition,
  ChallengeLeaderboardEntry,
  FriendProfile,
} from "@/lib/challenges/types";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

type Achievement = {
  description: string | null;
  display_order: number | null;
  icon: string | null;
  id: number;
  name: string | null;
};

type UserAchievement = {
  achieved_at: string | null;
  achievement_id: number | null;
};

export default async function ChallengesPage() {
  if (!hasSupabaseConfig()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [
    challengesResult,
    accountsResult,
    allAccountsResult,
    achievementsResult,
    userAchievementsResult,
  ] = await Promise.all([
    supabase
      .from("challenge_definitions")
      .select(
        "id,slug,title,subtitle,description,starting_cash,starts_at,ends_at,is_active,created_at"
      )
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("challenge_accounts")
      .select(
        "id,challenge_id,user_id,cash_balance,starting_cash,total_value,realized_gain_loss,unrealized_gain_loss,created_at,updated_at"
      )
      .eq("user_id", user.id),
    supabase
      .from("challenge_accounts")
      .select(
        "id,challenge_id,user_id,cash_balance,starting_cash,total_value,realized_gain_loss,unrealized_gain_loss,created_at,updated_at"
      )
      .order("total_value", { ascending: false })
      .limit(100),
    supabase
      .from("achievements")
      .select("id,name,description,icon,display_order")
      .order("display_order", { ascending: true }),
    supabase
      .from("user_achievements")
      .select("achievement_id,achieved_at")
      .eq("user_id", user.id),
  ]);
  const setupErrors = [
    challengesResult.error?.message,
    accountsResult.error?.message,
    allAccountsResult.error?.message,
    achievementsResult.error?.message,
    userAchievementsResult.error?.message,
  ].filter(Boolean);
  const challenges = (challengesResult.data ?? []) as ChallengeDefinition[];
  const accounts = (accountsResult.data ?? []) as ChallengeAccount[];
  const allAccounts = (allAccountsResult.data ?? []) as ChallengeAccount[];
  const achievements = (achievementsResult.data ?? []) as Achievement[];
  const userAchievements = (userAchievementsResult.data ??
    []) as UserAchievement[];
  const profileIds = allAccounts
    .map((account) => account.user_id)
    .filter((id): id is string => Boolean(id));
  const profilesResult = profileIds.length
    ? await supabase
        .from("friend_profiles")
        .select('auth_user_id,email,"First Name","Last Name"')
        .in("auth_user_id", profileIds)
    : { data: [], error: null };
  const profiles = new Map(
    ((profilesResult.data ?? []) as FriendProfile[])
      .filter((profile) => profile.auth_user_id)
      .map((profile) => [profile.auth_user_id as string, profile])
  );
  const leaderboardEntries = allAccounts
    .map((account) => {
      const startingCash = Number(account.starting_cash ?? 100);
      const totalEquity = Number(account.total_value ?? startingCash);
      const gainLoss = totalEquity - startingCash;

      return {
        challengeId: account.challenge_id,
        displayName: formatDisplayName(
          account.user_id ? profiles.get(account.user_id) : undefined
        ),
        gainLoss,
        gainLossPercent:
          startingCash > 0 ? Number(((gainLoss / startingCash) * 100).toFixed(2)) : 0,
        rank: 0,
        totalEquity,
        userId: account.user_id ?? "",
      };
    });
  const leaderboardsByChallengeId = new Map<number, ChallengeLeaderboardEntry[]>();

  challenges.forEach((challenge) => {
    leaderboardsByChallengeId.set(
      challenge.id,
      leaderboardEntries
        .filter((entry) => entry.challengeId === challenge.id)
        .sort((left, right) => right.totalEquity - left.totalEquity)
        .map((entry, index) => ({
          displayName: entry.displayName,
          gainLoss: entry.gainLoss,
          gainLossPercent: entry.gainLossPercent,
          rank: index + 1,
          totalEquity: entry.totalEquity,
          userId: entry.userId,
        }))
    );
  });
  const accountsByChallengeId = new Map(
    accounts
      .filter((account) => account.challenge_id)
      .map((account) => [account.challenge_id as number, account])
  );

  return (
    <main className="min-h-screen bg-[#0B1426] text-white font-bold">
      <div className="grid min-h-screen lg:h-screen lg:grid-cols-[240px_1fr] lg:overflow-hidden">
        <AppSidebar current="challenges" />

        <AppContent>
          <header className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
                Challenges
              </h1>
            </div>
            <form action={logout}>
              <button
                className="rounded-full border border-white/15 px-4 py-2 text-sm text-zinc-200 hover:bg-white/10"
                type="submit"
              >
                Logout
              </button>
            </form>
          </header>

          <div className="mt-6">
            <ChallengeSearchBar />
          </div>

          {setupErrors.length ? (
            <section className="mt-10 max-w-3xl border-y border-yellow-400/20 py-6">
              <p className="text-lg font-black text-yellow-100">
                Challenge tables are not ready yet.
              </p>
              <p className="mt-3 text-sm font-semibold leading-6 text-yellow-100/80">
                Run the SQL in docs/challenges-sql.md, then refresh this page.
              </p>
              <p className="mt-4 text-xs font-bold text-yellow-100/70">
                {setupErrors.join(" ")}
              </p>
            </section>
          ) : (
            <ChallengesDashboard
              accountsByChallengeId={accountsByChallengeId}
              achievements={achievements}
              challenges={challenges}
              leaderboardsByChallengeId={leaderboardsByChallengeId}
              userAchievements={userAchievements}
            />
          )}
        </AppContent>
      </div>
    </main>
  );
}
