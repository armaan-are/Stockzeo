import type { SupabaseClient, User } from "@supabase/supabase-js";

export type AdminProfile = {
  created_at: string | null;
  email: string | null;
  id: number;
  role: string | null;
  user_id: string | null;
};

export async function getAdminProfile(
  supabase: SupabaseClient,
  user: User | null
) {
  if (!user) {
    return null;
  }

  const { data, error } = await supabase
    .from("admin_roles")
    .select("id,user_id,email,role,created_at")
    .or(`user_id.eq.${user.id},email.eq.${user.email ?? ""}`)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data as AdminProfile | null;
}

export async function requireAdmin(supabase: SupabaseClient, user: User | null) {
  const admin = await getAdminProfile(supabase, user);

  if (!admin || admin.role !== "admin") {
    throw new Error("Admin access required.");
  }

  return admin;
}

