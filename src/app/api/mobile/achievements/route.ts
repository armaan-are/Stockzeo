import { apiOk } from "@/lib/api/responses";
import { requireSupabaseUser, routeError } from "@/lib/api/guards";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const auth = await requireSupabaseUser(request, {
      limit: 60,
      scope: "mobile-achievements:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const [definitionsResult, earnedResult] = await Promise.all([
      supabase
        .from("achievements")
        .select("id,name,description,icon,slug,display_order")
        .order("display_order", { ascending: true }),
      supabase
        .from("user_achievements")
        .select("achievement_id,achieved_at")
        .eq("user_id", user.id),
    ]);

    if (definitionsResult.error) {
      throw new Error(definitionsResult.error.message);
    }

    if (earnedResult.error) {
      throw new Error(earnedResult.error.message);
    }

    return apiOk({
      achievements: definitionsResult.data ?? [],
      earned: earnedResult.data ?? [],
    });
  } catch (error) {
    return routeError(error, "Unable to load mobile achievements.", 400);
  }
}
