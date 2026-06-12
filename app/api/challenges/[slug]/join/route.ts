import { apiOk } from "@/lib/api/responses";
import { awardAchievement } from "@/lib/achievements/engine";
import { ensurePrimaryCampusMembership, getCampusStatus } from "@/lib/campus/account";
import { guardMutation, requireRegisteredUser, routeError } from "@/lib/api/guards";
import {
  getChallengeBySlug,
  getChallengeSnapshot,
  joinChallenge,
} from "@/lib/challenges/account";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await guardMutation(request, { limit: 20, scope: "challenge-join", windowMs: 60_000 });

    const { slug } = await params;
    const auth = await requireRegisteredUser(request, {
      limit: 20,
      scope: "challenge-join:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const service = createServiceClient();
    await ensurePrimaryCampusMembership(service, user);
    const campus = await getCampusStatus(service, user);

    const challenge = await getChallengeBySlug(service, slug, campus.campus?.id);

    if (!challenge || !challenge.is_active) {
      throw new Error("Challenge is not available.");
    }

    await joinChallenge({
      campusId: campus.campus?.id,
      challenge,
      service,
      userId: user.id,
    });
    await awardAchievement(service, user.id, "challenge-accepted");
    const snapshot = await getChallengeSnapshot({
      campusId: campus.campus?.id,
      challenge,
      service,
      session: supabase,
      userId: user.id,
    });

    revalidatePath("/challenges");
    revalidatePath(`/challenges/${slug}`);

    return apiOk({ snapshot });
  } catch (error) {
    return routeError(error, "Unable to join challenge.", 400);
  }
}
