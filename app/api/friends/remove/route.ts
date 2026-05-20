import { apiError, apiOk } from "@/lib/api/responses";
import { assertSameOrigin } from "@/lib/security/request";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    if (!hasSupabaseConfig()) {
      throw new Error("Add your Supabase URL and anon key to .env.local.");
    }

    const body = (await request.json()) as { friendshipId?: unknown };
    const friendshipId = Number(body.friendshipId);

    if (!Number.isFinite(friendshipId)) {
      throw new Error("Choose a friend to remove.");
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return apiError("You must be signed in to remove friends.", 401);
    }

    const { error } = await supabase
      .from("friendships")
      .delete()
      .eq("id", friendshipId)
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

    if (error) {
      throw new Error(error.message);
    }

    revalidatePath("/friends");
    revalidatePath("/challenges");

    return apiOk({ ok: true });
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Unable to remove friend.",
      400
    );
  }
}
