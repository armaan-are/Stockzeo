import { apiError, apiOk } from "@/lib/api/responses";
import { assertSameOrigin, isUuid } from "@/lib/security/request";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    if (!hasSupabaseConfig()) {
      throw new Error("Add your Supabase URL and anon key to .env.local.");
    }

    const body = (await request.json()) as { targetUserId?: unknown };
    const targetUserId =
      typeof body.targetUserId === "string" ? body.targetUserId : "";

    if (!isUuid(targetUserId)) {
      throw new Error("Choose a trader to add.");
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return apiError("You must be signed in to add friends.", 401);
    }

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
    return apiError(
      error instanceof Error ? error.message : "Unable to send friend request.",
      400
    );
  }
}
