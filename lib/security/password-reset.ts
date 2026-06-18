import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export const PASSWORD_RESET_COOKIE = "stockzeo-password-reset";
export const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

function hashValue(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function normalizeEmail(email: string | null | undefined) {
  return email?.trim().toLowerCase() ?? "";
}

export async function createPasswordResetRequest(
  service: SupabaseClient,
  email: string
) {
  const normalizedEmail = normalizeEmail(email);
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS).toISOString();
  const { error } = await service.from("password_reset_requests").insert({
    email_hash: hashValue(normalizedEmail),
    expires_at: expiresAt,
    token_hash: hashValue(token),
  });

  if (error) {
    throw new Error(error.message);
  }

  return { expiresAt, token };
}

export async function verifyPasswordResetRequest(
  service: SupabaseClient,
  user: User,
  token: string
) {
  const email = normalizeEmail(user.email);

  if (!email || !token) {
    throw new Error("This password reset link is invalid or expired.");
  }

  const { data, error } = await service
    .from("password_reset_requests")
    .update({ verified_at: new Date().toISOString() })
    .eq("email_hash", hashValue(email))
    .eq("token_hash", hashValue(token))
    .is("consumed_at", null)
    .gt("expires_at", new Date().toISOString())
    .select("id,expires_at")
    .maybeSingle();

  if (error || !data) {
    throw new Error("This password reset link is invalid or expired.");
  }

  return data as { expires_at: string; id: number };
}

export async function consumePasswordResetRequest(
  service: SupabaseClient,
  user: User,
  token: string
) {
  await verifyPasswordResetRequest(service, user, token);

  const { error } = await service
    .from("password_reset_requests")
    .update({ consumed_at: new Date().toISOString() })
    .eq("email_hash", hashValue(normalizeEmail(user.email)))
    .eq("token_hash", hashValue(token))
    .is("consumed_at", null);

  if (error) {
    throw new Error(error.message);
  }
}
