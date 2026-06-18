"use server";

import { createAppUrl, getRequestAppOrigin } from "@/lib/app-url";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { createCampusVerificationRequest } from "@/lib/campus/account";
import { createServiceClient } from "@/lib/supabase/service";
import { createPasswordResetRequest } from "@/lib/security/password-reset";
import { getPasswordValidationMessage } from "@/lib/security/password";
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
      message: error instanceof Error ? error.message : "Unable to update profile.",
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
      message: error instanceof Error ? error.message : "Unable to update email.",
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

    const { supabase } = await getAuthenticatedUser();
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      throw new Error(error.message);
    }

    return { message: "Password updated.", status: "success" };
  } catch (error) {
    return {
      message: error instanceof Error ? error.message : "Unable to update password.",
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
      message:
        error instanceof Error ? error.message : "Unable to send password reset.",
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
      message:
        error instanceof Error ? error.message : "Unable to verify campus email.",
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
    const service = createServiceClient();
    const { error } = await service.auth.admin.deleteUser(user.id);

    if (error) {
      throw new Error(error.message);
    }

    await supabase.auth.signOut({ scope: "global" });
  } catch (error) {
    return {
      message:
        error instanceof Error ? error.message : "Unable to delete account.",
      status: "error",
    };
  }

  redirect("/");
}
