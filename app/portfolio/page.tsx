import AppSidebar from "@/components/app-sidebar";
import { logout } from "@/app/auth/actions";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function PortfolioPage() {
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
        <AppSidebar current="portfolio" />

        <div className="px-5 py-6 sm:px-8 lg:overflow-y-auto lg:px-10">
          <header className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-300">
                Portfolio
              </p>
              <h1 className="mt-2 text-4xl font-semibold tracking-tight">
                Portfolio workspace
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
              This page is ready for the dedicated portfolio view. The shared
              navigation is now wired in here so the app structure stays
              consistent while we build out the rest of the portfolio surface.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
