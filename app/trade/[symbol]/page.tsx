import { logout } from "@/app/auth/actions";
import TradeDesk from "@/app/trade/trade-desk";
import AppSidebar from "@/components/app-sidebar";
import { recordStockClick } from "@/lib/market/clicks";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { getAccountSnapshot } from "@/lib/trading/account";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

function cleanSymbol(symbol: string) {
  return symbol.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, "");
}

export default async function StockTradePage({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  if (!hasSupabaseConfig()) {
    redirect("/login");
  }

  const { symbol } = await params;
  const selectedSymbol = cleanSymbol(symbol);

  if (!selectedSymbol) {
    redirect("/trade");
  }

  await recordStockClick(selectedSymbol);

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
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-zinc-500"
              >
                <Link className="hover:text-emerald-300" href="/dashboard">
                  Dashboard
                </Link>
                <span>/</span>
                <Link className="hover:text-emerald-300" href="/trade">
                  Trade
                </Link>
                <span>/</span>
                <span className="text-emerald-300">{selectedSymbol}</span>
              </nav>
              <h1 className="mt-2 text-3xl font-bold tracking-tight">
                Buy {selectedSymbol}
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

          <TradeDesk initialAccount={account} initialSymbol={selectedSymbol} />
        </div>
      </div>
    </main>
  );
}
