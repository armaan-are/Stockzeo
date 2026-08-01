import { apiOk } from "@/lib/api/responses";
import { requireAdmin } from "@/lib/admin/access";
import { guardMutation, readJsonBody, requireSupabaseUser, routeError } from "@/lib/api/guards";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

type ChallengePayload = {
  description?: unknown;
  id?: unknown;
  is_active?: unknown;
  slug?: unknown;
  starting_cash?: unknown;
  subtitle?: unknown;
  title?: unknown;
};

function cleanPayload(body: ChallengePayload) {
  return {
    description: typeof body.description === "string" ? body.description.trim() : "",
    is_active: body.is_active === false ? false : true,
    slug:
      typeof body.slug === "string"
        ? body.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "")
        : "",
    starting_cash: Number.isFinite(Number(body.starting_cash))
      ? Number(body.starting_cash)
      : 100,
    subtitle: typeof body.subtitle === "string" ? body.subtitle.trim() : "",
    title: typeof body.title === "string" ? body.title.trim() : "",
  };
}

async function authorize(request: Request) {
  const auth = await requireSupabaseUser(request, {
    limit: 30,
    scope: "admin-challenges:user",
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
    await guardMutation(request, { limit: 20, scope: "admin-challenges", windowMs: 60_000 });
    const auth = await authorize(request);

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const payload = cleanPayload(await readJsonBody<ChallengePayload>(request));

    if (!payload.slug || !payload.title) {
      throw new Error("Challenge slug and title are required.");
    }

    const { data, error } = await auth.supabase
      .from("challenge_definitions")
      .insert(payload)
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    await audit(auth.supabase, auth.user.id, "create", "challenge", payload.slug);
    revalidatePath("/challenges");
    return apiOk({ challenge: data }, 201);
  } catch (error) {
    return routeError(error, "Unable to create challenge.", 400);
  }
}

export async function PATCH(request: Request) {
  try {
    await guardMutation(request, { limit: 20, scope: "admin-challenges", windowMs: 60_000 });
    const auth = await authorize(request);

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const body = await readJsonBody<ChallengePayload>(request);
    const id = Number(body.id);
    const payload = cleanPayload(body);

    if (!Number.isFinite(id)) {
      throw new Error("Challenge id is required.");
    }

    const { data, error } = await auth.supabase
      .from("challenge_definitions")
      .update(payload)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    await audit(auth.supabase, auth.user.id, "update", "challenge", String(id));
    revalidatePath("/challenges");
    return apiOk({ challenge: data });
  } catch (error) {
    return routeError(error, "Unable to update challenge.", 400);
  }
}

export async function DELETE(request: Request) {
  try {
    await guardMutation(request, { limit: 20, scope: "admin-challenges", windowMs: 60_000 });
    const auth = await authorize(request);

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { id } = await readJsonBody<{ id?: unknown }>(request);
    const challengeId = Number(id);

    if (!Number.isFinite(challengeId)) {
      throw new Error("Challenge id is required.");
    }

    const { error } = await auth.supabase
      .from("challenge_definitions")
      .delete()
      .eq("id", challengeId);

    if (error) {
      throw new Error(error.message);
    }

    await audit(auth.supabase, auth.user.id, "delete", "challenge", String(challengeId));
    revalidatePath("/challenges");
    return apiOk({ ok: true });
  } catch (error) {
    return routeError(error, "Unable to delete challenge.", 400);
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
