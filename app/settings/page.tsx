import AppSidebar from "@/components/app-sidebar";
import { AppContent } from "@/components/content-container";
import { logout } from "@/app/auth/actions";
import SettingsDashboard from "@/app/settings/settings-dashboard";
import {
  ensurePrimaryCampusMembership,
  getCampusStatus,
  type CampusStatus,
} from "@/lib/campus/account";
import { getLinkedAuthProviders } from "@/lib/auth/linked-providers";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  if (!hasSupabaseConfig()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let campusStatus: CampusStatus | null = null;
  let campusError = "";

  try {
    const service = createServiceClient();
    await ensurePrimaryCampusMembership(service, user);
    campusStatus = await getCampusStatus(service, user);
  } catch (error) {
    campusError = error instanceof Error ? error.message : "Campus status unavailable.";
  }

  const [profileResult, holdingsResult, tradesResult] = await Promise.all([
    supabase
      .from("users")
      .select('"First Name","Last Name",email,age')
      .eq("auth_user_id", user.id)
      .maybeSingle(),
    supabase.from("holdings").select("id").eq("user_id", user.id),
    supabase.from("trades").select("id").eq("user_id", user.id),
  ]);
  const setupErrors = [
    profileResult.error?.message,
    holdingsResult.error?.message,
    tradesResult.error?.message,
    campusError,
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-[#0B1426] text-white font-bold">
      <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
        <AppSidebar current="settings" />

        <AppContent width="app">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
                Account settings
              </h1>
            </div>
            <form action={logout}>
              <button
                className="rounded-full border border-white/15 px-4 py-2 text-sm text-zinc-200 transition hover:bg-white/10"
                type="submit"
              >
                Logout
              </button>
            </form>
          </header>

          {setupErrors.length ? (
            <section className="mt-10 max-w-3xl rounded-2xl border border-yellow-400/20 bg-yellow-400/10 p-5">
              <p className="text-lg font-black text-yellow-100">
                Settings data is not fully ready.
              </p>
              <p className="mt-3 text-sm font-semibold leading-6 text-yellow-100/80">
                Check the Supabase schema and RLS policies for user-scoped app
                tables.
              </p>
              <p className="mt-4 text-xs font-bold text-yellow-100/70">
                {setupErrors.join(" ")}
              </p>
            </section>
          ) : (
            <SettingsDashboard
              accountCreatedAt={user.created_at ?? null}
              campusStatus={campusStatus}
              holdingsCount={holdingsResult.data?.length ?? 0}
              identitiesCount={user.identities?.length ?? 0}
              lastSignInAt={user.last_sign_in_at ?? null}
              linkedAuthProviders={getLinkedAuthProviders(user)}
              profile={profileResult.data}
              tradesCount={tradesResult.data?.length ?? 0}
              userEmail={user.email ?? profileResult.data?.email ?? ""}
            />
          )}
        </AppContent>
      </div>
    </main>
  );
}
