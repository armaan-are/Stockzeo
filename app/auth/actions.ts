"use server";

import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { awardAchievement } from "@/lib/achievements/engine";
import { createAppUrl, getRequestAppOrigin } from "@/lib/app-url";
import { createPasswordResetRequest } from "@/lib/security/password-reset";
import { getPasswordValidationMessage } from "@/lib/security/password";
import { assertRateLimit } from "@/lib/security/rate-limit";
import { sanitizeReturnPath } from "@/lib/security/request";
import { createServiceClient } from "@/lib/supabase/service";
import {
  DEFAULT_STARTING_CASH,
} from "@/lib/trading/constants";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

type AuthActionState = {
  message?: string;
};

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

function getField(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function getAge(formData: FormData) {
  const age = Number(getField(formData, "age"));
  return Number.isInteger(age) && age > 0 ? age : null;
}

async function ensureStarterPortfolio(supabase: SupabaseClient, userId: string) {
  const starterCashBalance = DEFAULT_STARTING_CASH;

  const { data, error } = await supabase
    .from("portfolios")
    .upsert(
      {
        user_id: userId,
        cash_balance: starterCashBalance,
        daily_change_amount: 0,
        daily_change_percent: 0,
        realized_gain_loss: 0,
        starting_balance: starterCashBalance,
        total_value: 0,
        unrealized_gain_loss: 0,
      },
      {
        onConflict: "user_id",
        ignoreDuplicates: true,
      }
    )
    .select("total_value,cash_balance")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    return error;
  }

  const { error: snapshotError } = await supabase.from("portfolio_history").upsert(
    {
      user_id: userId,
      cash_balance: Number(data?.cash_balance ?? starterCashBalance),
      total_value: Number(data?.total_value ?? 0),
      recorded_on: new Date().toISOString().slice(0, 10),
    },
    {
      onConflict: "user_id,recorded_on",
    }
  );

  return snapshotError;
}

async function ensureUserProfile(
  supabase: SupabaseClient,
  profile: {
    age: number | null;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    userId: string;
  }
) {
  const { error } = await supabase.from("users").upsert(
    {
      auth_user_id: profile.userId,
      "First Name": profile.firstName,
      "Last Name": profile.lastName,
      email: profile.email,
      age: profile.age,
      role: profile.role,
    },
    {
      onConflict: "auth_user_id",
    }
  );

  return error;
}

export async function ensureAuthenticatedUserSetup(supabase: SupabaseClient) {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return error ?? new Error("No authenticated user.");
  }

  const metadata = user.user_metadata ?? {};
  const fullName =
    typeof metadata.full_name === "string" ? metadata.full_name.trim() : "";
  const [fallbackFirstName = "StockZeo", ...fallbackLastNameParts] =
    fullName.split(" ").filter(Boolean);
  const firstName =
    typeof metadata.first_name === "string" && metadata.first_name.trim()
      ? metadata.first_name.trim()
      : fallbackFirstName;
  const lastName =
    typeof metadata.last_name === "string" && metadata.last_name.trim()
      ? metadata.last_name.trim()
      : fallbackLastNameParts.join(" ") || "Trader";
  const age =
    typeof metadata.age === "number" && Number.isInteger(metadata.age)
      ? metadata.age
      : null;

  const profileError = await ensureUserProfile(supabase, {
    age,
    email: user.email ?? "",
    firstName,
    lastName,
    role: "user",
    userId: user.id,
  });

  if (profileError) {
    return profileError;
  }

  const portfolioError = await ensureStarterPortfolio(supabase, user.id);

  if (portfolioError) {
    return portfolioError;
  }

  await awardAchievement(supabase, user.id, "account-opened");

  return null;
}

export async function login(
  _state: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = getField(formData, "email");
  const password = getField(formData, "password");
  const next = sanitizeReturnPath(getField(formData, "next") || null);

  if (!email || !password) {
    return { message: "Email and password are required." };
  }

  try {
    await assertRateLimit({
      key: `auth:login:${email.toLowerCase()}`,
      limit: 8,
      windowMs: 60_000,
    });
  } catch (error) {
    return {
      message: error instanceof Error ? error.message : "Too many sign-in attempts.",
    };
  }

  if (!hasSupabaseConfig()) {
    return { message: "Add your Supabase URL and anon key to .env.local." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { message: error.message };
  }

  if (data.user) {
    const setupError = await ensureAuthenticatedUserSetup(supabase);

    if (setupError) {
      return { message: setupError.message };
    }
  }

  redirect(next);
}

export async function signup(
  _state: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const firstName = getField(formData, "firstName");
  const lastName = getField(formData, "lastName");
  const email = getField(formData, "email");
  const password = getField(formData, "password");
  const age = getAge(formData);
  const next = sanitizeReturnPath(getField(formData, "next") || null);
  const role = "user";

  if (!firstName || !lastName || !email || !password || !age) {
    return { message: "All signup fields are required." };
  }

  const passwordValidationMessage = getPasswordValidationMessage(password);

  if (passwordValidationMessage) {
    return { message: `${passwordValidationMessage}.` };
  }

  try {
    await assertRateLimit({
      key: `auth:signup:${email.toLowerCase()}`,
      limit: 5,
      windowMs: 60_000,
    });
  } catch (error) {
    return {
      message: error instanceof Error ? error.message : "Too many signup attempts.",
    };
  }

  if (!hasSupabaseConfig()) {
    return { message: "Add your Supabase URL and anon key to .env.local." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        first_name: firstName,
        last_name: lastName,
        age,
        role,
      },
    },
  });

  if (error) {
    return { message: error.message };
  }

  if (!data.user) {
    return { message: "Check your email to finish creating your account." };
  }

  const profileError = await ensureUserProfile(supabase, {
    age,
    email,
    firstName,
    lastName,
    role,
    userId: data.user.id,
  });

  if (profileError) {
    return { message: profileError.message };
  }

  const portfolioError = await ensureStarterPortfolio(supabase, data.user.id);

  if (portfolioError) {
    return { message: portfolioError.message };
  }

  await awardAchievement(supabase, data.user.id, "account-opened");

  redirect(next);
}

export async function requestPasswordReset(
  _state: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = getField(formData, "email");

  if (!email) {
    return { message: "Enter the email on your account." };
  }

  try {
    await assertRateLimit({
      key: `auth:reset:${email.toLowerCase()}`,
      limit: 5,
      windowMs: 60_000,
    });
  } catch (error) {
    return {
      message:
        error instanceof Error ? error.message : "Too many reset requests.",
    };
  }

  if (!hasSupabaseConfig()) {
    return { message: "Add your Supabase URL and anon key to .env.local." };
  }

  try {
    const requestHeaders = await headers();
    const origin = getRequestAppOrigin(requestHeaders);
    const { token } = await createPasswordResetRequest(
      createServiceClient(),
      email
    );
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: createAppUrl(
        `/auth/callback?next=/reset-password&reset_request=${encodeURIComponent(token)}`,
        origin
      ),
    });

    if (error) {
      console.warn("[auth] Password reset request failed.", error);
    }
  } catch (error) {
    console.warn("[auth] Password reset request failed.", error);
  }

  return {
    message: "If an account exists for that email, a reset link is on the way.",
  };
}

export async function signInWithProvider(formData: FormData) {
  const provider = getField(formData, "provider");
  const next = sanitizeReturnPath(getField(formData, "next") || null);

  if (provider !== "google" && provider !== "apple") {
    return;
  }

  await assertRateLimit({
    key: `auth:oauth:${provider}`,
    limit: 30,
    windowMs: 60_000,
  });

  if (!hasSupabaseConfig()) {
    redirect(
      `/login?authError=missing-config&next=${encodeURIComponent(next)}`
    );
  }

  const requestHeaders = await headers();
  const origin = getRequestAppOrigin(requestHeaders);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: createAppUrl(`/auth/callback?next=${encodeURIComponent(next)}`, origin),
    },
  });

  if (error || !data.url) {
    redirect(
      `/login?authError=${encodeURIComponent(
        error?.message ?? "Could not start OAuth sign in."
      )}&next=${encodeURIComponent(next)}`
    );
  }

  redirect(data.url);
}

export async function logout() {
  if (!hasSupabaseConfig()) {
    redirect("/");
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
