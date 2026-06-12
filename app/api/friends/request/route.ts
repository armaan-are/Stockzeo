import { apiOk } from "@/lib/api/responses";
import {
  guardMutation,
  readJsonBody,
  requireRegisteredUser,
  routeError,
} from "@/lib/api/guards";
import { isUuid } from "@/lib/security/request";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await guardMutation(request, { limit: 20, scope: "friend-request", windowMs: 60_000 });

    const body = await readJsonBody<{ targetUserId?: unknown }>(request);
    const targetUserId =
      typeof body.targetUserId === "string" ? body.targetUserId : "";

    if (!isUuid(targetUserId)) {
      throw new Error("Choose a trader to add.");
    }

    const auth = await requireRegisteredUser(request, {
      limit: 20,
      scope: "friend-request:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;

    if (targetUserId === user.id) {
      throw new Error("You cannot add yourself.");
    }

    const { data: existing, error: existingError } = await supabase
      .from("friendships")
      .select("id,status")
      .or(
        `and(requester_id.eq.${user.id},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${user.id})`
      )
      .maybeSingle();

    if (existingError) {
      throw new Error(existingError.message);
    }

    if (existing) {
      return apiOk({ ok: true });
    }

    const { error } = await supabase.from("friendships").insert({
      addressee_id: targetUserId,
      requester_id: user.id,
      status: "pending",
    });

    if (error) {
      throw new Error(error.message);
    }

    revalidatePath("/challenges");

    return apiOk({ ok: true });
  } catch (error) {
    return routeError(error, "Unable to send friend request.", 400);
  }
}
