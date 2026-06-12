import { apiOk } from "@/lib/api/responses";
import { requireAdmin } from "@/lib/admin/access";
import { guardMutation, readJsonBody, requireSupabaseUser, routeError } from "@/lib/api/guards";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await guardMutation(request, { limit: 20, scope: "admin-campus", windowMs: 60_000 });
    const auth = await requireSupabaseUser(request);
    if (auth.response || !auth.user) return auth.response;
    await requireAdmin(auth.supabase, auth.user);
    const body = await readJsonBody<{
      aliases?: unknown;
      domain?: unknown;
      name?: unknown;
    }>(request);
    const domain =
      typeof body.domain === "string" ? body.domain.trim().toLowerCase() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const aliases = Array.isArray(body.aliases)
      ? body.aliases
          .filter((alias): alias is string => typeof alias === "string")
          .map((alias) => alias.trim().toLowerCase())
          .filter((alias) => alias.endsWith(".edu"))
      : [];
    if (!domain.endsWith(".edu") || !name) {
      throw new Error("Provide a .edu domain and campus name.");
    }

    const service = createServiceClient();
    const { data: campus, error } = await service
      .from("campuses")
      .upsert({ domain, name }, { onConflict: "domain" })
      .select("id,domain,name")
      .single();
    if (error) throw new Error(error.message);
    const { error: aliasError } = await service.from("campus_domains").upsert(
      Array.from(new Set([domain, ...aliases])).map((alias) => ({
        campus_id: campus.id,
        domain: alias,
      })),
      { onConflict: "domain" }
    );
    if (aliasError) throw new Error(aliasError.message);
    return apiOk({ campus });
  } catch (error) {
    return routeError(error, "Unable to save campus.", 400);
  }
}
