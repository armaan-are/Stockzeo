import { apiOk } from "@/lib/api/responses";
import { requireRegisteredUser, routeError } from "@/lib/api/guards";
import { sanitizeSearchTerm } from "@/lib/security/request";
import { createServiceClient } from "@/lib/supabase/service";
import {
  PUBLIC_FRIEND_PROFILE_SELECT,
  toPublicFriendProfile,
  type PublicFriendProfile,
} from "@/lib/friends/public-profile";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim() ?? "";

    if (query.length < 2) {
      return apiOk({ results: [] });
    }

    const auth = await requireRegisteredUser(request, {
      limit: 40,
      scope: "friend-search:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { user } = auth;
    const cleanQuery = sanitizeSearchTerm(query);

    if (cleanQuery.length < 2) {
      return apiOk({ results: [] });
    }

    const service = createServiceClient();
    const { data, error } = await service
      .from("users")
      .select(PUBLIC_FRIEND_PROFILE_SELECT)
      .neq("auth_user_id", user.id)
      .or(
        `email.ilike.%${cleanQuery}%,"First Name".ilike.%${cleanQuery}%,"Last Name".ilike.%${cleanQuery}%`
      )
      .limit(8);

    if (error) {
      throw new Error(error.message);
    }

    return apiOk({
      results: ((data ?? []) as PublicFriendProfile[]).map(toPublicFriendProfile),
    });
  } catch (error) {
    return routeError(error, "Unable to search friends.", 400);
  }
}
