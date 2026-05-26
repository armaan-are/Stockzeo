import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getCampusDisplayName, getCampusIdentityFromEmail } from "./domain";

export type Campus = {
  domain: string;
  id: number;
  name: string;
};

export type CampusStatus = {
  campus: Campus | null;
  eligiblePrimaryEmail: boolean;
  pendingEmail: string | null;
  verifiedEmail: string | null;
};

export async function ensurePrimaryCampusMembership(
  service: SupabaseClient,
  user: User
) {
  const identity =
    user.email_confirmed_at && user.email
      ? getCampusIdentityFromEmail(user.email)
      : null;

  if (!identity) {
    return null;
  }

  return activateCampusMembership(service, user.id, user.email as string);
}

export async function getCampusStatus(service: SupabaseClient, user: User) {
  const [{ data: membership }, { data: pending }] = await Promise.all([
    service
      .from("campus_memberships")
      .select("verified_email,campuses(id,name,domain)")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle(),
    service
      .from("campus_email_verifications")
      .select("email")
      .eq("user_id", user.id)
      .is("consumed_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const joinedCampus = membership?.campuses;
  const campusRow = Array.isArray(joinedCampus) ? joinedCampus[0] : joinedCampus;

  return {
    campus: campusRow
      ? {
          domain: String(campusRow.domain),
          id: Number(campusRow.id),
          name: String(campusRow.name),
        }
      : null,
    eligiblePrimaryEmail: Boolean(
      user.email_confirmed_at && getCampusIdentityFromEmail(user.email)
    ),
    pendingEmail: pending?.email ?? null,
    verifiedEmail: membership?.verified_email ?? null,
  } satisfies CampusStatus;
}

export async function activateCampusMembership(
  service: SupabaseClient,
  userId: string,
  email: string
) {
  const identity = getCampusIdentityFromEmail(email);

  if (!identity) {
    throw new Error("Use a school email address ending in .edu.");
  }

  const { data: mapped } = await service
    .from("campus_domains")
    .select("campus_id,campuses(id,name,domain)")
    .eq("domain", identity.domain)
    .maybeSingle();
  const joinedMappedCampus = mapped?.campuses;
  const mappedCampus = Array.isArray(joinedMappedCampus)
    ? joinedMappedCampus[0]
    : joinedMappedCampus;
  let campus = mappedCampus
    ? {
        domain: String(mappedCampus.domain),
        id: Number(mappedCampus.id),
        name: String(mappedCampus.name),
      }
    : null;

  if (!campus) {
    const { data, error } = await service
      .from("campuses")
      .upsert(
        {
          domain: identity.domain,
          name: getCampusDisplayName(identity),
        },
        { onConflict: "domain" }
      )
      .select("id,name,domain")
      .single();

    if (error) {
      throw new Error(error.message);
    }

    campus = data as Campus;
    await service.from("campus_domains").upsert(
      { campus_id: campus.id, domain: identity.domain },
      { onConflict: "domain" }
    );
  }

  await service
    .from("campus_memberships")
    .update({ is_active: false })
    .eq("user_id", userId)
    .neq("campus_id", campus.id);

  const { error } = await service.from("campus_memberships").upsert(
    {
      campus_id: campus.id,
      is_active: true,
      user_id: userId,
      verified_at: new Date().toISOString(),
      verified_email: email.trim().toLowerCase(),
    },
    { onConflict: "user_id,campus_id" }
  );

  if (error) {
    throw new Error(error.message);
  }

  return campus;
}

export async function createCampusVerificationRequest(
  service: SupabaseClient,
  userId: string,
  email: string
) {
  const identity = getCampusIdentityFromEmail(email);

  if (!identity) {
    throw new Error("Use a school email address ending in .edu.");
  }

  const token = randomBytes(32).toString("hex");
  const tokenHash = hashCampusToken(token);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const { error } = await service.from("campus_email_verifications").insert({
    email: email.trim().toLowerCase(),
    expires_at: expiresAt,
    token_hash: tokenHash,
    user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return { expiresAt, token };
}

export async function consumeCampusVerification(
  service: SupabaseClient,
  userId: string,
  token: string
) {
  const { data, error } = await service
    .from("campus_email_verifications")
    .select("id,email,expires_at,consumed_at")
    .eq("user_id", userId)
    .eq("token_hash", hashCampusToken(token))
    .maybeSingle();

  if (error || !data || data.consumed_at || new Date(data.expires_at) <= new Date()) {
    throw new Error("This campus verification link is invalid or expired.");
  }

  const campus = await activateCampusMembership(service, userId, data.email);
  await service
    .from("campus_email_verifications")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", data.id);

  return campus;
}

function hashCampusToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
