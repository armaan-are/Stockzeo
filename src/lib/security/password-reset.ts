import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export const PASSWORD_RESET_COOKIE = "stockzeo-password-reset";
export const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
const PASSWORD_RESET_RESERVATION_SECONDS = 5 * 60;

export type PasswordResetReservation = {
  expiresAt: string;
  requestId: number;
  reservationId: string;
};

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

  const { data, error } = await service.rpc("verify_password_reset_request", {
    p_email_hash: hashValue(email),
    p_token_hash: hashValue(token),
  });
  const resetRequest = Array.isArray(data) ? data[0] : data;

  if (error || !resetRequest) {
    throw new Error("This password reset link is invalid or expired.");
  }

  return resetRequest as { expires_at: string; id: number };
}

export async function reservePasswordResetRequest(
  service: SupabaseClient,
  user: User,
  token: string
) {
  const email = normalizeEmail(user.email);

  if (!email || !token) {
    throw new Error("This password reset link is invalid or expired.");
  }

  const reservationId = randomUUID();
  const { data, error } = await service.rpc("reserve_password_reset_request", {
    p_email_hash: hashValue(email),
    p_reservation_id: reservationId,
    p_reservation_seconds: PASSWORD_RESET_RESERVATION_SECONDS,
    p_token_hash: hashValue(token),
  });
  const resetRequest = Array.isArray(data) ? data[0] : data;

  if (error || !resetRequest) {
    throw new Error(
      "This password reset link is invalid, expired, or already being used."
    );
  }

  return {
    expiresAt: String(resetRequest.expires_at),
    requestId: Number(resetRequest.id),
    reservationId,
  } satisfies PasswordResetReservation;
}

export async function consumePasswordResetRequest(
  service: SupabaseClient,
  reservation: PasswordResetReservation
) {
  const { data, error } = await service.rpc("consume_password_reset_request", {
    p_request_id: reservation.requestId,
    p_reservation_id: reservation.reservationId,
  });

  if (error || data !== true) {
    throw new Error("Unable to finalize the password reset request.");
  }
}

export async function releasePasswordResetReservation(
  service: SupabaseClient,
  reservation: PasswordResetReservation
) {
  const { error } = await service.rpc("release_password_reset_reservation", {
    p_request_id: reservation.requestId,
    p_reservation_id: reservation.reservationId,
  });

  if (error) {
    console.error("[auth] Unable to release password reset reservation.", error);
  }
}
