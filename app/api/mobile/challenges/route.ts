import { apiOk } from "@/lib/api/responses";
import { requireSupabaseUser, routeError } from "@/lib/api/guards";
import { ensurePrimaryCampusMembership, getCampusStatus } from "@/lib/campus/account";
import { getChallengeSnapshot } from "@/lib/challenges/account";
import type { ChallengeDefinition } from "@/lib/challenges/types";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

const definitionSelect =
  "id,slug,title,subtitle,description,starting_cash,starts_at,ends_at,is_active,created_at,kind,scope,cadence,scoring_mode,rules,allowed_symbols,achievement_slug,category,difficulty,featured,icon_key,objective_amount,sort_order";

export async function GET(request: Request) {
  try {
    const auth = await requireSupabaseUser(request, {
      limit: 60,
      scope: "mobile-challenges:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const service = createServiceClient();
    await ensurePrimaryCampusMembership(service, user);
    const campus = await getCampusStatus(service, user);
    const [
      challengeResult,
      achievementsResult,
      userAchievementsResult,
      categoriesResult,
      assignmentsResult,
    ] = await Promise.all([
      service
        .from("challenge_definitions")
        .select(definitionSelect)
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("featured", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(40),
      service
        .from("achievements")
        .select("id,slug,name,description,icon,display_order")
        .order("display_order", { ascending: true }),
      service
        .from("user_achievements")
        .select("achievement_id,achieved_at")
        .eq("user_id", user.id),
      service
        .from("challenge_categories")
        .select("id,slug,title,subtitle,sort_order")
        .order("sort_order", { ascending: true }),
      service
        .from("challenge_category_assignments")
        .select("category_id,challenge_id,sort_order")
        .order("sort_order", { ascending: true }),
    ]);

    if (
      challengeResult.error ||
      achievementsResult.error ||
      userAchievementsResult.error ||
      categoriesResult.error ||
      assignmentsResult.error
    ) {
      throw new Error(
        challengeResult.error?.message ||
          achievementsResult.error?.message ||
          userAchievementsResult.error?.message ||
          categoriesResult.error?.message ||
          assignmentsResult.error?.message
      );
    }

    const challenges = ((challengeResult.data ?? []) as ChallengeDefinition[]).filter(
      (challenge) => challenge.scope !== "campus" || campus.campus
    );
    const snapshots = await Promise.all(
      challenges.map((challenge) =>
        getChallengeSnapshot({
          campusId: campus.campus?.id,
          challenge,
          service,
          session: supabase,
          userId: user.id,
        })
      )
    );

    return apiOk({
      achievements: achievementsResult.data ?? [],
      campus,
      categories: categoriesResult.data ?? [],
      categoryAssignments: assignmentsResult.data ?? [],
      snapshots,
      userAchievements: userAchievementsResult.data ?? [],
    });
  } catch (error) {
    return routeError(error, "Unable to load mobile challenges.", 400);
  }
}
