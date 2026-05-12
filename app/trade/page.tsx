import { logout } from "@/app/auth/actions";
import TradeDiscovery from "@/app/trade/trade-discovery";
import AppSidebar from "@/components/app-sidebar";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { getAccountSnapshot } from "@/lib/trading/account";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function TradePage() {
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

  const account = await getAccountSnapshot(supabase, user.id);

  return (
    <main className="min-h-screen bg-[#0B1426] text-white">
      <div className="grid min-h-screen lg:h-screen lg:grid-cols-[240px_1fr] lg:overflow-hidden">
        <AppSidebar current="trade" />

        <div className="px-5 py-6 sm:px-8 lg:overflow-y-auto lg:px-10">
          <header className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
                Trade stocks
              </h1>
            </div>
            <form action={logout}>
              <button
                className="rounded-full border border-white/15 px-4 py-2 text-sm font-bold text-zinc-200 hover:bg-white/10"
                type="submit"
              >
                Logout
              </button>
            </form>
          </header>

          <TradeDiscovery initialAccount={account} />
        </div>
      </div>
    </main>
  );
}
