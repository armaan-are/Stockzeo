import { apiOk } from "@/lib/api/responses";
import { requireAdmin } from "@/lib/admin/access";
import { guardMutation, readJsonBody, requireSupabaseUser, routeError } from "@/lib/api/guards";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

type AchievementPayload = {
  description?: unknown;
  display_order?: unknown;
  icon?: unknown;
  id?: unknown;
  name?: unknown;
  slug?: unknown;
};

function cleanPayload(body: AchievementPayload) {
  return {
    description: typeof body.description === "string" ? body.description.trim() : "",
    display_order: Number.isFinite(Number(body.display_order))
      ? Number(body.display_order)
      : 0,
    icon: typeof body.icon === "string" ? body.icon.trim().slice(0, 8) : "SZ",
    name: typeof body.name === "string" ? body.name.trim() : "",
    slug:
      typeof body.slug === "string"
        ? body.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "")
        : "",
  };
}

async function authorize(request: Request) {
  const auth = await requireSupabaseUser(request, {
    limit: 30,
    scope: "admin-achievements:user",
    windowMs: 60_000,
  });

  if (auth.response || !auth.user) {
    return { ...auth, admin: null };
  }

  const admin = await requireAdmin(auth.supabase, auth.user);
  return { ...auth, admin };
}

export async function POST(request: Request) {
  try {
    await guardMutation(request, { limit: 20, scope: "admin-achievements", windowMs: 60_000 });
    const auth = await authorize(request);

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const payload = cleanPayload(await readJsonBody<AchievementPayload>(request));

    if (!payload.slug || !payload.name) {
      throw new Error("Achievement slug and name are required.");
    }

    const { data, error } = await auth.supabase
      .from("achievements")
      .insert(payload)
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    await audit(auth.supabase, auth.user.id, "create", "achievement", payload.slug);
    revalidatePath("/achievements");
    return apiOk({ achievement: data }, 201);
  } catch (error) {
    return routeError(error, "Unable to create achievement.", 400);
  }
}

export async function PATCH(request: Request) {
  try {
    await guardMutation(request, { limit: 20, scope: "admin-achievements", windowMs: 60_000 });
    const auth = await authorize(request);

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const body = await readJsonBody<AchievementPayload>(request);
    const id = Number(body.id);
    const payload = cleanPayload(body);

    if (!Number.isFinite(id)) {
      throw new Error("Achievement id is required.");
    }

    const { data, error } = await auth.supabase
      .from("achievements")
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    await audit(auth.supabase, auth.user.id, "update", "achievement", String(id));
    revalidatePath("/achievements");
    return apiOk({ achievement: data });
  } catch (error) {
    return routeError(error, "Unable to update achievement.", 400);
  }
}

export async function DELETE(request: Request) {
  try {
    await guardMutation(request, { limit: 20, scope: "admin-achievements", windowMs: 60_000 });
    const auth = await authorize(request);

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { id } = await readJsonBody<{ id?: unknown }>(request);
    const achievementId = Number(id);

    if (!Number.isFinite(achievementId)) {
      throw new Error("Achievement id is required.");
    }

    const { error } = await auth.supabase
      .from("achievements")
      .delete()
      .eq("id", achievementId);

    if (error) {
      throw new Error(error.message);
    }

    await audit(auth.supabase, auth.user.id, "delete", "achievement", String(achievementId));
    revalidatePath("/achievements");
    return apiOk({ ok: true });
  } catch (error) {
    return routeError(error, "Unable to delete achievement.", 400);
  }
}

async function audit(
  supabase: Awaited<ReturnType<typeof authorize>>["supabase"],
  adminUserId: string,
  action: string,
  targetType: string,
  targetId: string
) {
  const { error } = await supabase.from("admin_audit_log").insert({
    action,
    admin_user_id: adminUserId,
    target_id: targetId,
    target_type: targetType,
  });

  if (error) {
    throw new Error(`Admin audit log write failed: ${error.message}`);
  }
}
