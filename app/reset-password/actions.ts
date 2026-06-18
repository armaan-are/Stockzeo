"use server";

import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getPasswordValidationMessage } from "@/lib/security/password";
import {
  consumePasswordResetRequest,
  PASSWORD_RESET_COOKIE,
  verifyPasswordResetRequest,
} from "@/lib/security/password-reset";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type ResetPasswordState = {
  message?: string;
};

function getField(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function completePasswordReset(
  _state: ResetPasswordState,
  formData: FormData
): Promise<ResetPasswordState> {
  const password = getField(formData, "password");
  const confirmPassword = getField(formData, "confirmPassword");
  const validationMessage = getPasswordValidationMessage(
    password,
    confirmPassword
  );

  if (validationMessage) {
    return { message: `${validationMessage}.` };
  }

  if (!hasSupabaseConfig()) {
    return { message: "Password reset is not configured." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      message: "This reset session is invalid or expired. Request a new link.",
    };
  }

  const cookieStore = await cookies();
  const resetRequestToken = cookieStore.get(PASSWORD_RESET_COOKIE)?.value ?? "";

  if (!resetRequestToken) {
    return {
      message: "This reset session is invalid or expired. Request a new link.",
    };
  }

  try {
    await verifyPasswordResetRequest(
      createServiceClient(),
      user,
      resetRequestToken
    );
  } catch (error) {
    cookieStore.delete(PASSWORD_RESET_COOKIE);
    return {
      message:
        error instanceof Error
          ? error.message
          : "This reset session is invalid or expired. Request a new link.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return { message: error.message };
  }

  await consumePasswordResetRequest(
    createServiceClient(),
    user,
    resetRequestToken
  );
  cookieStore.delete(PASSWORD_RESET_COOKIE);
  await supabase.auth.signOut({ scope: "global" });
  redirect("/login?authStatus=password-updated");
}
