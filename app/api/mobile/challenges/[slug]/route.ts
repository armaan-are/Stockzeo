import { apiOk } from "@/lib/api/responses";
import { requireSupabaseUser, routeError } from "@/lib/api/guards";
import { ensurePrimaryCampusMembership, getCampusStatus } from "@/lib/campus/account";
import { getChallengeBySlug, getChallengeSnapshot } from "@/lib/challenges/account";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const auth = await requireSupabaseUser(request, {
      limit: 60,
      scope: "mobile-challenge-detail:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { slug } = await context.params;
    const { supabase, user } = auth;
    const service = createServiceClient();
    await ensurePrimaryCampusMembership(service, user);
    const campus = await getCampusStatus(service, user);
    const challenge = await getChallengeBySlug(service, slug, campus.campus?.id);

    if (!challenge) {
      throw new Error("Challenge is not available.");
    }

    const snapshot = await getChallengeSnapshot({
      campusId: campus.campus?.id,
      challenge,
      service,
      session: supabase,
      userId: user.id,
    });

    return apiOk({ campus, snapshot });
  } catch (error) {
    return routeError(error, "Unable to load mobile challenge.", 400);
  }
}
