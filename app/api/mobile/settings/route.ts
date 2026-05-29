import { apiOk } from "@/lib/api/responses";
import { requireSupabaseUser, routeError } from "@/lib/api/guards";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const auth = await requireSupabaseUser(request, {
      limit: 60,
      scope: "mobile-settings:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const [profileResult, holdingsResult, tradesResult, campusResult] =
      await Promise.all([
        supabase
          .from("users")
          .select('"First Name","Last Name",age,email,role,created_at')
          .eq("auth_user_id", user.id)
          .maybeSingle(),
        supabase
          .from("holdings")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id),
        supabase
          .from("trades")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id),
        supabase
          .from("campus_verifications")
          .select("status,campus_email,requested_at,verified_at")
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);

    if (profileResult.error) throw new Error(profileResult.error.message);
    if (holdingsResult.error) throw new Error(holdingsResult.error.message);
    if (tradesResult.error) throw new Error(tradesResult.error.message);

    return apiOk({
      accountCreatedAt: user.created_at,
      campusStatus: campusResult.error ? null : campusResult.data,
      holdingsCount: holdingsResult.count ?? 0,
      identitiesCount: user.identities?.length ?? 0,
      lastSignInAt: user.last_sign_in_at,
      profile: profileResult.data,
      tradesCount: tradesResult.count ?? 0,
      userEmail: user.email ?? "",
    });
  } catch (error) {
    return routeError(error, "Unable to load mobile settings.", 400);
  }
}
