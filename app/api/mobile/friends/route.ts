import { apiOk } from "@/lib/api/responses";
import { requireSupabaseUser, routeError } from "@/lib/api/guards";
import { createServiceClient } from "@/lib/supabase/service";

type Friendship = {
  addressee_id: string | null;
  id: number;
  requester_id: string | null;
  status: string | null;
};

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const auth = await requireSupabaseUser(request, {
      limit: 60,
      scope: "mobile-friends:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const service = createServiceClient();
    const friendshipsResult = await supabase
      .from("friendships")
      .select("id,requester_id,addressee_id,status,created_at,updated_at")
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
      .order("updated_at", { ascending: false });

    if (friendshipsResult.error) {
      throw new Error(friendshipsResult.error.message);
    }

    const friendships = (friendshipsResult.data ?? []) as Friendship[];
    const friendIds = [
      ...new Set(
        friendships
          .flatMap((friendship) => [
            friendship.requester_id,
            friendship.addressee_id,
          ])
          .filter((id): id is string => Boolean(id && id !== user.id))
      ),
    ];

    const [profilesResult, tradesResult] = await Promise.all([
      friendIds.length
        ? service
            .from("users")
            .select('auth_user_id,email,"First Name","Last Name"')
            .in("auth_user_id", friendIds)
        : Promise.resolve({ data: [], error: null }),
      friendIds.length
        ? supabase
            .from("trades")
            .select("id,user_id,symbol,side,quantity,price,total_amount,created_at")
            .in("user_id", friendIds)
            .order("created_at", { ascending: false })
            .limit(50)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (profilesResult.error) throw new Error(profilesResult.error.message);
    if (tradesResult.error) throw new Error(tradesResult.error.message);

    return apiOk({
      friendships,
      profiles: profilesResult.data ?? [],
      trades: tradesResult.data ?? [],
      userId: user.id,
    });
  } catch (error) {
    return routeError(error, "Unable to load mobile friends.", 400);
  }
}
