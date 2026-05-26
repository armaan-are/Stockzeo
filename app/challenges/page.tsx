import { logout } from "@/app/auth/actions";
import ChallengeSearchBar from "@/app/challenges/challenge-search-bar";
import ChallengesDashboard from "@/app/challenges/challenges-dashboard";
import AppSidebar from "@/components/app-sidebar";
import { AppContent } from "@/components/content-container";
import {
  ensurePrimaryCampusMembership,
  getCampusStatus,
  type CampusStatus,
} from "@/lib/campus/account";
import { getChallengeSnapshot } from "@/lib/challenges/account";
import type {
  ChallengeAccount,
  ChallengeDefinition,
  ChallengeLeaderboardEntry,
} from "@/lib/challenges/types";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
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
  if (!hasSupabaseConfig()) redirect("/login");
  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) redirect("/login");

  let setupError = "";
  let challenges: ChallengeDefinition[] = [];
  let achievements: Achievement[] = [];
  let userAchievements: UserAchievement[] = [];
  let campusStatus: CampusStatus | null = null;
  const accountsByChallengeId = new Map<number, ChallengeAccount>();
  const leaderboardsByChallengeId = new Map<number, ChallengeLeaderboardEntry[]>();

  try {
    const service = createServiceClient();
    await ensurePrimaryCampusMembership(service, user);
    campusStatus = await getCampusStatus(service, user);
    const [challengeResult, achievementsResult, userAchievementsResult] =
      await Promise.all([
        service
          .from("challenge_definitions")
          .select(
            "id,slug,title,subtitle,description,starting_cash,starts_at,ends_at,is_active,created_at,kind,scope,cadence,scoring_mode,rules,allowed_symbols,achievement_slug"
          )
          .eq("is_active", true)
          .order("created_at", { ascending: false }),
        service
          .from("achievements")
          .select("id,name,description,icon,display_order")
          .order("display_order", { ascending: true }),
        service
          .from("user_achievements")
          .select("achievement_id,achieved_at")
          .eq("user_id", user.id),
      ]);

    if (challengeResult.error || achievementsResult.error || userAchievementsResult.error) {
      throw new Error(
        challengeResult.error?.message ||
          achievementsResult.error?.message ||
          userAchievementsResult.error?.message
      );
    }

    challenges = (challengeResult.data ?? []).filter(
      (challenge) => challenge.scope !== "campus" || campusStatus?.campus
    ) as ChallengeDefinition[];
    achievements = (achievementsResult.data ?? []) as Achievement[];
    userAchievements = (userAchievementsResult.data ?? []) as UserAchievement[];
    const snapshots = await Promise.all(
      challenges.map(async (challenge) => ({
        challenge,
        snapshot: await getChallengeSnapshot({
          campusId: campusStatus?.campus?.id,
          challenge,
          service,
          session,
          userId: user.id,
        }),
      }))
    );

    snapshots.forEach(({ challenge, snapshot }) => {
      if (snapshot.account) accountsByChallengeId.set(challenge.id, snapshot.account);
      leaderboardsByChallengeId.set(challenge.id, snapshot.globalLeaderboard);
    });
  } catch (error) {
    setupError = error instanceof Error ? error.message : "Challenge data unavailable.";
  }

  return (
    <main className="min-h-screen bg-[#0B1426] text-white font-bold">
      <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
        <AppSidebar current="challenges" />
        <AppContent>
          <header className="flex items-center justify-between gap-4">
            <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">Challenges</h1>
            <form action={logout}>
              <button className="rounded-full border border-white/15 px-4 py-2 text-sm text-zinc-200 hover:bg-white/10" type="submit">
                Logout
              </button>
            </form>
          </header>
          <div className="mt-6"><ChallengeSearchBar /></div>
          {setupError ? (
            <section className="mt-10 max-w-3xl border-y border-yellow-400/20 py-6">
              <p className="text-lg font-black text-yellow-100">Challenge arenas are not ready yet.</p>
              <p className="mt-3 text-sm font-semibold leading-6 text-yellow-100/80">
                Apply the latest Supabase migrations and configure the service-role server secret.
              </p>
              <p className="mt-4 text-xs font-bold text-yellow-100/70">{setupError}</p>
            </section>
          ) : (
            <ChallengesDashboard
              accountsByChallengeId={accountsByChallengeId}
              achievements={achievements}
              campusStatus={campusStatus}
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
