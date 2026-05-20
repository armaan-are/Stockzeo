import { apiError, apiOk } from "@/lib/api/responses";
import { getChallengeBySlug } from "@/lib/challenges/account";
import { assertSameOrigin } from "@/lib/security/request";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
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
      return apiError("You must be signed in to leave challenges.", 401);
    }

    const challenge = await getChallengeBySlug(supabase, slug);

    if (!challenge) {
      throw new Error("Challenge is not available.");
    }

    const { data: account, error: accountLookupError } = await supabase
      .from("challenge_accounts")
      .select("id")
      .eq("challenge_id", challenge.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (accountLookupError) {
      throw new Error(accountLookupError.message);
    }

    if (!account) {
      return apiOk({ ok: true });
    }

    const [tradesDeleteResult, holdingsDeleteResult] = await Promise.all([
      supabase
        .from("challenge_trades")
        .delete()
        .eq("challenge_account_id", account.id)
        .eq("user_id", user.id),
      supabase
        .from("challenge_holdings")
        .delete()
        .eq("challenge_account_id", account.id)
        .eq("user_id", user.id),
    ]);

    if (tradesDeleteResult.error) {
      throw new Error(tradesDeleteResult.error.message);
    }

    if (holdingsDeleteResult.error) {
      throw new Error(holdingsDeleteResult.error.message);
    }

    const { data: deletedAccounts, error } = await supabase
      .from("challenge_accounts")
      .delete()
      .eq("challenge_id", challenge.id)
      .eq("user_id", user.id)
      .select("id");

    if (error) {
      throw new Error(error.message);
    }

    if (!deletedAccounts?.length) {
      throw new Error(
        "Challenge account was not removed. Run the latest challenge RLS SQL and try again."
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
