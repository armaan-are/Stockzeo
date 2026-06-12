import { apiError, apiOk } from "@/lib/api/responses";
import { ensurePrimaryCampusMembership, getCampusStatus } from "@/lib/campus/account";
import { getChallengeBySlug, getChallengeSnapshot } from "@/lib/challenges/account";
import { guardMutation, requireRegisteredUser } from "@/lib/api/guards";
import { createServiceClient } from "@/lib/supabase/service";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await guardMutation(request, { limit: 20, scope: "challenge-leave", windowMs: 60_000 });

    const { slug } = await params;
    const auth = await requireRegisteredUser(request, {
      limit: 20,
      scope: "challenge-leave:user",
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
    const account = snapshot.account;

    if (!account) {
      return apiOk({ ok: true });
    }

    const { data: deletedAccounts, error } = await service
      .from("challenge_accounts")
      .delete()
      .eq("id", account.id)
      .select("id");

    if (error) {
      throw new Error(error.message);
    }

    if (!deletedAccounts?.length) {
      throw new Error(
        "Challenge account was not removed."
      );
    }

    revalidatePath("/challenges");
    revalidatePath(`/challenges/${slug}`);

    return apiOk({ ok: true });
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Unable to leave challenge.",
      400
    );
  }
}
