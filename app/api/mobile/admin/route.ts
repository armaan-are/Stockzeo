import { apiOk } from "@/lib/api/responses";
import { requireSupabaseUser, routeError } from "@/lib/api/guards";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const auth = await requireSupabaseUser(request, {
      limit: 30,
      scope: "mobile-admin:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const profileResult = await supabase
      .from("users")
      .select("role")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (profileResult.error) {
      throw new Error(profileResult.error.message);
    }

    if (profileResult.data?.role !== "admin") {
      return new Response(JSON.stringify({ error: "Admin access required." }), {
        headers: { "Content-Type": "application/json" },
        status: 403,
      });
    }

    const [usersResult, achievementsResult, challengesResult] =
      await Promise.all([
        supabase
          .from("users")
          .select("id,auth_user_id,email,role,created_at")
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("achievements")
          .select("id,name,slug,display_order")
          .order("display_order", { ascending: true }),
        supabase
          .from("challenges")
          .select("id,title,slug,status,created_at")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

    return apiOk({
      achievements: achievementsResult.error ? [] : achievementsResult.data ?? [],
      challenges: challengesResult.error ? [] : challengesResult.data ?? [],
      users: usersResult.error ? [] : usersResult.data ?? [],
    });
  } catch (error) {
    return routeError(error, "Unable to load mobile admin.", 400);
  }
}
