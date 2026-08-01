"use server";

import { createAppUrl, getRequestAppOrigin } from "@/lib/app-url";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { createCampusVerificationRequest } from "@/lib/campus/account";
import { createServiceClient } from "@/lib/supabase/service";
import { createPasswordResetRequest } from "@/lib/security/password-reset";
import { getPasswordValidationMessage } from "@/lib/security/password";
import {
  hasRecentAuthentication,
  RECENT_AUTH_MESSAGE,
} from "@/lib/security/recent-auth";
import {
  assertRateLimit,
  getHeaderRateLimitKey,
} from "@/lib/security/rate-limit";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export type SettingsActionState = {
  message?: string;
  status?: "error" | "success";
};

function getField(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function cleanName(value: string) {
  return value.replace(/\s+/g, " ").slice(0, 80);
}

function cleanAge(value: string) {
  const age = Number(value);

  return Number.isInteger(age) && age >= 13 && age <= 120 ? age : null;
}

function getSafeActionError(error: unknown, fallback: string) {
  if (error instanceof Error && error.name === "RateLimitError") {
    return error.message;
  }

  console.error("[settings] Action failed.", error);
  return fallback;
}

async function assertSettingsRateLimit(
  scope: string,
  userId: string,
  limit: number,
  windowMs: number
) {
  const requestHeaders = await headers();

  await assertRateLimit({
    key: getHeaderRateLimitKey(requestHeaders, `${scope}:ip`),
    limit: Math.max(limit * 3, limit + 5),
    windowMs,
  });
  await assertRateLimit({
    key: `${scope}:user:${userId}`,
    limit,
    windowMs,
  });
}

async function getAuthenticatedUser() {
  if (!hasSupabaseConfig()) {
    throw new Error("Add your Supabase URL and anon key to .env.local.");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("You must be signed in to update settings.");
  }

  return { supabase, user };
}

export async function updateProfile(
  _state: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  try {
    const firstName = cleanName(getField(formData, "firstName"));
    const lastName = cleanName(getField(formData, "lastName"));
    const age = cleanAge(getField(formData, "age"));

    if (!firstName || !lastName || !age) {
      return {
        message: "Enter your first name, last name, and an age between 13 and 120.",
        status: "error",
      };
    }

    const { supabase, user } = await getAuthenticatedUser();
    await assertSettingsRateLimit("settings:profile", user.id, 20, 15 * 60_000);
    const { error: profileError } = await supabase.from("users").upsert(
      {
        auth_user_id: user.id,
        "First Name": firstName,
        "Last Name": lastName,
        age,
        email: user.email ?? "",
        role: "user",
      },
      { onConflict: "auth_user_id" }
    );

    if (profileError) {
      throw new Error(profileError.message);
    }

    const { error: metadataError } = await supabase.auth.updateUser({
      data: {
        age,
        first_name: firstName,
        full_name: `${firstName} ${lastName}`,
        last_name: lastName,
        role: "user",
      },
    });

    if (metadataError) {
      throw new Error(metadataError.message);
    }

    revalidatePath("/settings");
    revalidatePath("/dashboard");
    revalidatePath("/account");

    return { message: "Profile updated.", status: "success" };
  } catch (error) {
    return {
      message: getSafeActionError(error, "Unable to update profile."),
      status: "error",
    };
  }
}

export async function updateEmail(
  _state: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  try {
    const email = getField(formData, "email").toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { message: "Enter a valid email address.", status: "error" };
    }

    const { supabase, user } = await getAuthenticatedUser();

    if (!hasRecentAuthentication(user.last_sign_in_at)) {
      return { message: RECENT_AUTH_MESSAGE, status: "error" };
    }

    await assertSettingsRateLimit("settings:email", user.id, 5, 15 * 60_000);

    if (email === user.email?.toLowerCase()) {
      return { message: "That email is already on your account.", status: "success" };
    }

    const { error } = await supabase.auth.updateUser({ email });

    if (error) {
      throw new Error(error.message);
    }

    return {
      message: "Check your inbox to confirm the new email address.",
      status: "success",
    };
  } catch (error) {
    return {
      message: getSafeActionError(error, "Unable to update email."),
      status: "error",
    };
  }
}

export async function updatePassword(
  _state: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  try {
    const password = getField(formData, "password");
    const confirmPassword = getField(formData, "confirmPassword");
    const validationMessage = getPasswordValidationMessage(
      password,
      confirmPassword
    );

    if (validationMessage) {
      return { message: `${validationMessage}.`, status: "error" };
    }

    const { supabase, user } = await getAuthenticatedUser();

    if (!hasRecentAuthentication(user.last_sign_in_at)) {
      return { message: RECENT_AUTH_MESSAGE, status: "error" };
    }

    await assertSettingsRateLimit("settings:password", user.id, 5, 15 * 60_000);
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      throw new Error(error.message);
    }

    return { message: "Password updated.", status: "success" };
  } catch (error) {
    return {
      message: getSafeActionError(error, "Unable to update password."),
      status: "error",
    };
  }
}

export async function sendPasswordReset(
  _state: SettingsActionState,
  _formData: FormData
): Promise<SettingsActionState> {
  void _state;
  void _formData;

  try {
    const { supabase, user } = await getAuthenticatedUser();

    if (!user.email) {
      return { message: "No email is attached to this account.", status: "error" };
    }

    await assertSettingsRateLimit(
      "settings:password-reset",
      user.id,
      3,
      15 * 60_000
    );

    const requestHeaders = await headers();
    const origin = getRequestAppOrigin(requestHeaders);
    const { token } = await createPasswordResetRequest(
      createServiceClient(),
      user.email
    );
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
      redirectTo: createAppUrl(
        `/auth/callback?next=/reset-password&reset_request=${encodeURIComponent(token)}`,
        origin
      ),
    });

    if (error) {
      throw new Error(error.message);
    }

    return { message: "Password reset email sent.", status: "success" };
  } catch (error) {
    return {
      message: getSafeActionError(error, "Unable to send password reset."),
      status: "error",
    };
  }
}

export async function requestCampusVerification(
  _state: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  try {
    const campusEmail = getField(formData, "campusEmail").toLowerCase();
    const { user } = await getAuthenticatedUser();
    await assertSettingsRateLimit(
      "settings:campus-verification",
      user.id,
      5,
      30 * 60_000
    );
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.CAMPUS_VERIFY_FROM;

    if (!apiKey || !from) {
      throw new Error("Campus email delivery is not configured yet.");
    }

    const service = createServiceClient();
    const { token } = await createCampusVerificationRequest(
      service,
      user.id,
      campusEmail
    );
    const requestHeaders = await headers();
    const origin = getRequestAppOrigin(requestHeaders);
    const verifyUrl = createAppUrl(
      `/api/campus/verify?token=${encodeURIComponent(token)}`,
      origin
    );
    const response = await fetch("https://api.resend.com/emails", {
      body: JSON.stringify({
        from,
        html: `<p>Verify your StockZeo campus access:</p><p><a href="${verifyUrl}">Join your campus arena</a></p><p>This link expires in 30 minutes.</p>`,
        subject: "Verify your StockZeo campus",
        to: [campusEmail],
      }),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      method: "POST",
    });

    if (!response.ok) {
      throw new Error("Unable to send campus verification email.");
    }

    revalidatePath("/settings");
    return {
      message: "Check your school inbox for a campus verification link.",
      status: "success",
    };
  } catch (error) {
    return {
      message: getSafeActionError(error, "Unable to verify campus email."),
      status: "error",
    };
  }
}

export async function deleteAccount(
  _state: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  const confirmation = getField(formData, "confirmation");

  if (confirmation !== "DELETE") {
    return {
      message: "Type DELETE to confirm account deletion.",
      status: "error",
    };
  }

  try {
    const { supabase, user } = await getAuthenticatedUser();

    if (!hasRecentAuthentication(user.last_sign_in_at)) {
      return { message: RECENT_AUTH_MESSAGE, status: "error" };
    }

    await assertSettingsRateLimit("settings:delete", user.id, 3, 60 * 60_000);
    const service = createServiceClient();
    const { error } = await service.auth.admin.deleteUser(user.id);

    if (error) {
      throw new Error(error.message);
    }

    await supabase.auth.signOut({ scope: "global" });
  } catch (error) {
    return {
      message: getSafeActionError(error, "Unable to delete account."),
      status: "error",
    };
  }

  redirect("/");
}
