import { apiError, apiOk } from "@/lib/api/responses";
import { sanitizeSearchTerm } from "@/lib/security/request";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (!hasSupabaseConfig()) {
      throw new Error("Add your Supabase URL and anon key to .env.local.");
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim() ?? "";

    if (query.length < 2) {
      return apiOk({ results: [] });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return apiError("You must be signed in to find friends.", 401);
    }

    const cleanQuery = sanitizeSearchTerm(query);

    if (cleanQuery.length < 2) {
      return apiOk({ results: [] });
    }

    const { data, error } = await supabase
      .from("friend_profiles")
      .select('auth_user_id,email,"First Name","Last Name"')
      .neq("auth_user_id", user.id)
      .or(
        `email.ilike.%${cleanQuery}%,"First Name".ilike.%${cleanQuery}%,"Last Name".ilike.%${cleanQuery}%`
      )
      .limit(8);

    if (error) {
      throw new Error(error.message);
    }

    return apiOk({ results: data ?? [] });
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Unable to search friends.",
      400
    );
  }
}
