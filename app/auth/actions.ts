"use server";

import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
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
  const { error } = await supabase.from("portfolios").upsert(
    {
      user_id: userId,
      cash_balance: 100000,
      daily_change_amount: 0,
      daily_change_percent: 0,
      realized_gain_loss: 0,
      starting_balance: 100000,
      total_value: 100000,
      unrealized_gain_loss: 0,
    },
    {
      onConflict: "user_id",
      ignoreDuplicates: true,
    }
  );

  return error;
}

async function ensureUserProfile(
  supabase: SupabaseClient,
  profile: {
    age: number;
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

export async function login(
  _state: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = getField(formData, "email");
  const password = getField(formData, "password");

  if (!email || !password) {
    return { message: "Email and password are required." };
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
    const portfolioError = await ensureStarterPortfolio(supabase, data.user.id);

    if (portfolioError) {
      return { message: portfolioError.message };
    }
  }

  redirect("/dashboard");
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
  const role = getField(formData, "role") || "user";

  if (!firstName || !lastName || !email || !password || !age) {
    return { message: "All signup fields are required." };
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

  redirect("/dashboard");
}

export async function logout() {
  if (!hasSupabaseConfig()) {
    redirect("/login");
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
