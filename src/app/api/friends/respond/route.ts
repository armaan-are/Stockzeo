import { apiOk } from "@/lib/api/responses";
import {
  guardMutation,
  readJsonBody,
  requireRegisteredUser,
  routeError,
} from "@/lib/api/guards";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await guardMutation(request, { limit: 30, scope: "friend-respond", windowMs: 60_000 });

    const body = await readJsonBody<{
      friendshipId?: unknown;
      status?: unknown;
    }>(request);
    const friendshipId = Number(body.friendshipId);
    const status = body.status === "accepted" ? "accepted" : "declined";

    if (!Number.isFinite(friendshipId)) {
      throw new Error("Choose a friend request.");
    }

    const auth = await requireRegisteredUser(request, {
      limit: 30,
      scope: "friend-respond:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;

    const { error } = await supabase
      .from("friendships")
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", friendshipId)
      .eq("addressee_id", user.id);

    if (error) {
      throw new Error(error.message);
    }

    revalidatePath("/friends");
    revalidatePath("/challenges");

    return apiOk({ ok: true });
  } catch (error) {
    return routeError(error, "Unable to update friend request.", 400);
  }
}
