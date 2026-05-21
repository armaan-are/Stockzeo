"use server";

import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { getPasswordValidationMessage } from "@/lib/security/password";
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

  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return { message: error.message };
  }

  await supabase.auth.signOut({ scope: "global" });
  redirect("/login?authStatus=password-updated");
}
