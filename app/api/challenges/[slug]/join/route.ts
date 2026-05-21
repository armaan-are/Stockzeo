import { apiOk } from "@/lib/api/responses";
import { awardAchievement } from "@/lib/achievements/engine";
import { guardMutation, requireSupabaseUser, routeError } from "@/lib/api/guards";
import {
  getChallengeBySlug,
  getChallengeSnapshot,
  joinChallenge,
} from "@/lib/challenges/account";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    guardMutation(request, { limit: 20, scope: "challenge-join", windowMs: 60_000 });

    const { slug } = await params;
    const auth = await requireSupabaseUser(request, {
      limit: 20,
      scope: "challenge-join:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;

    const challenge = await getChallengeBySlug(supabase, slug);

    if (!challenge || !challenge.is_active) {
      throw new Error("Challenge is not available.");
    }

    await joinChallenge({ challenge, supabase, userId: user.id });
    await awardAchievement(supabase, user.id, "challenge-accepted");
    const snapshot = await getChallengeSnapshot({
      challenge,
      supabase,
      userId: user.id,
    });

    revalidatePath("/challenges");
    revalidatePath(`/challenges/${slug}`);

    return apiOk({ snapshot });
  } catch (error) {
    return routeError(error, "Unable to join challenge.", 400);
  }
}
