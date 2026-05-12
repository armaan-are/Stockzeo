import AppSidebar from "@/components/app-sidebar";
import { logout } from "@/app/auth/actions";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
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

  return (
    <main className="min-h-screen bg-[#0B1426] text-white">
      <div className="grid min-h-screen lg:h-screen lg:grid-cols-[240px_1fr] lg:overflow-hidden">
        <AppSidebar current="settings" />

        <div className="px-5 py-6 sm:px-8 lg:overflow-y-auto lg:px-10">
          <header className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-300">
                Settings
              </p>
              <h1 className="mt-2 text-4xl font-semibold tracking-tight">
                Account settings
              </h1>
            </div>
            <form action={logout}>
              <button
                className="rounded-full border border-white/15 px-4 py-2 text-sm text-zinc-200 hover:bg-white/10"
                type="submit"
              >
                Logout
              </button>
            </form>
          </header>

          <section className="mt-10 max-w-3xl">
            <p className="text-lg text-zinc-300">
              This is the starting point for user settings and account controls.
              The navigation now stays identical here and across the rest of the
              authenticated app.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
