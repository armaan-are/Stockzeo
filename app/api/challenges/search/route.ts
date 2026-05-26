import { apiError, apiOk } from "@/lib/api/responses";
import { ensurePrimaryCampusMembership, getCampusStatus } from "@/lib/campus/account";
import { sanitizeSearchTerm } from "@/lib/security/request";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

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
      return apiError("You must be signed in to search challenges.", 401);
    }

    const cleanQuery = sanitizeSearchTerm(query);

    if (cleanQuery.length < 2) {
      return apiOk({ results: [] });
    }

    const service = createServiceClient();
    await ensurePrimaryCampusMembership(service, user);
    const campus = await getCampusStatus(service, user);
    const { data, error } = await service
      .from("challenge_definitions")
      .select("id,slug,title,subtitle,description,starting_cash,ends_at,is_active,kind,scope,cadence")
      .eq("is_active", true)
      .or(
        `title.ilike.%${cleanQuery}%,subtitle.ilike.%${cleanQuery}%,description.ilike.%${cleanQuery}%`
      )
      .order("created_at", { ascending: false })
      .limit(8);

    if (error) {
      throw new Error(error.message);
    }

    return apiOk({
      results: (data ?? []).filter(
        (challenge) => challenge.scope !== "campus" || campus.campus
      ),
    });
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Unable to search challenges.",
      400
    );
  }
}
