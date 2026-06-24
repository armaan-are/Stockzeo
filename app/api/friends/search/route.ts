import { apiError, apiOk } from "@/lib/api/responses";
import { requireRegisteredUser } from "@/lib/api/guards";
import { sanitizeSearchTerm } from "@/lib/security/request";
import { createServiceClient } from "@/lib/supabase/service";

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
      .select('auth_user_id,email,"First Name","Last Name"')
      .neq("auth_user_id", user.id)
      .or(
        `email.ilike.%${cleanQuery}%,"First Name".ilike.%${cleanQuery}%,"Last Name".ilike.%${cleanQuery}%`
      )
      .limit(8);

    if (error) {
      throw new Error(error.message);
    }

    return apiOk({
      results: (data ?? []).map((profile) => ({
        ...profile,
        email: null,
      })),
    });
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Unable to search friends.",
      400
    );
  }
}
