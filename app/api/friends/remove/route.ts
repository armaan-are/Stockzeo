import { apiError, apiOk } from "@/lib/api/responses";
import { guardMutation, readJsonBody, requireRegisteredUser } from "@/lib/api/guards";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await guardMutation(request, { limit: 30, scope: "friend-remove", windowMs: 60_000 });

    const body = await readJsonBody<{ friendshipId?: unknown }>(request);
    const friendshipId = Number(body.friendshipId);

    if (!Number.isFinite(friendshipId)) {
      throw new Error("Choose a friend to remove.");
    }

    const auth = await requireRegisteredUser(request, {
      limit: 30,
      scope: "friend-remove:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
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
