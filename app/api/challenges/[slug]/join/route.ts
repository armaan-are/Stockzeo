import { apiError, apiOk } from "@/lib/api/responses";
import {
  getChallengeBySlug,
  getChallengeSnapshot,
  joinChallenge,
} from "@/lib/challenges/account";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { assertSameOrigin } from "@/lib/security/request";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    assertSameOrigin(request);

    if (!hasSupabaseConfig()) {
      throw new Error("Add your Supabase URL and anon key to .env.local.");
    }

    const { slug } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return apiError("You must be signed in to join challenges.", 401);
    }

    const challenge = await getChallengeBySlug(supabase, slug);

    if (!challenge || !challenge.is_active) {
      throw new Error("Challenge is not available.");
    }

    await joinChallenge({ challenge, supabase, userId: user.id });
    const snapshot = await getChallengeSnapshot({
      challenge,
      supabase,
      userId: user.id,
    });

    revalidatePath("/challenges");
    revalidatePath(`/challenges/${slug}`);

    return apiOk({ snapshot });
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Unable to join challenge.",
      400
    );
  }
}
