import { logout } from "@/app/auth/actions";
import AppSidebar from "@/components/app-sidebar";
import { AppContent } from "@/components/content-container";
import { requireAdmin } from "@/lib/admin/access";
import { getMarketNews } from "@/lib/market/finnhub";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function metric(label: string, value: number) {
  return (
    <div className="rounded-lg border border-white/10 bg-black/20 p-4">
      <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
        {label}
      </p>
      <p className="mt-2 text-3xl font-black text-white">{formatNumber(value)}</p>
    </div>
  );
}

export default async function AdminPage() {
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

  try {
    await requireAdmin(supabase, user);
  } catch {
    redirect("/dashboard");
  }

  const [
    usersResult,
    portfoliosResult,
    tradesResult,
    holdingsResult,
    watchlistsResult,
    challengesResult,
    achievementsResult,
    challengeTradesResult,
    auditResult,
    newsResult,
  ] = await Promise.all([
    supabase.from("users").select("auth_user_id,email,\"First Name\",\"Last Name\",created_at").order("created_at", { ascending: false }).limit(12),
    supabase.from("portfolios").select("id,user_id,cash_balance,total_value,realized_gain_loss,unrealized_gain_loss,updated_at").order("updated_at", { ascending: false }).limit(12),
    supabase.from("trades").select("id,user_id,symbol,side,quantity,price,total_amount,created_at").order("created_at", { ascending: false }).limit(12),
    supabase.from("holdings").select("id,user_id,symbol,quantity,current_price,average_cost,updated_at").order("updated_at", { ascending: false }).limit(12),
    supabase.from("watchlist_items").select("id,user_id,symbol,created_at").order("created_at", { ascending: false }).limit(12),
    supabase.from("challenge_definitions").select("id,slug,title,starting_cash,is_active,created_at").order("created_at", { ascending: false }).limit(12),
    supabase.from("achievements").select("id,slug,name,display_order,created_at").order("display_order", { ascending: true }),
    supabase.from("challenge_trades").select("id,user_id,symbol,side,total_amount,created_at").order("created_at", { ascending: false }).limit(12),
    supabase.from("admin_audit_log").select("id,admin_user_id,action,target_type,created_at").order("created_at", { ascending: false }).limit(10),
    getMarketNews().then((items) => ({ data: items, error: null })).catch((error) => ({ data: [], error })),
  ]);

  const counts = {
    achievements: achievementsResult.data?.length ?? 0,
    challengeTrades: challengeTradesResult.data?.length ?? 0,
    challenges: challengesResult.data?.length ?? 0,
    holdings: holdingsResult.data?.length ?? 0,
    portfolios: portfoliosResult.data?.length ?? 0,
    trades: tradesResult.data?.length ?? 0,
    users: usersResult.data?.length ?? 0,
    watchlists: watchlistsResult.data?.length ?? 0,
  };

  return (
    <main className="min-h-screen bg-[#050a12] pb-24 text-white font-bold lg:pb-0">
      <div className="grid min-h-screen lg:h-screen lg:grid-cols-[240px_1fr] lg:overflow-hidden">
        <AppSidebar current="admin" showAdmin />
        <AppContent>
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-300">
                Admin console
              </p>
              <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
                Operations cockpit
              </h1>
            </div>
            <form action={logout}>
              <button className="rounded-md border border-white/15 px-4 py-2 text-sm text-zinc-200 transition hover:bg-white/10" type="submit">
                Logout
              </button>
            </form>
          </header>

          <section className="mt-8 grid gap-3 md:grid-cols-4">
            {metric("Users sample", counts.users)}
            {metric("Portfolios sample", counts.portfolios)}
            {metric("Trades sample", counts.trades)}
            {metric("Challenges sample", counts.challenges)}
          </section>

          <section className="mt-8 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <AdminTable title="Recent users" rows={usersResult.data ?? []} />
            <AdminTable title="Portfolio ledger" rows={portfoliosResult.data ?? []} />
            <AdminTable title="Recent trades" rows={tradesResult.data ?? []} />
            <AdminTable title="Holdings monitor" rows={holdingsResult.data ?? []} />
            <AdminTable title="Watchlists" rows={watchlistsResult.data ?? []} />
            <AdminTable title="Challenge definitions" rows={challengesResult.data ?? []} />
            <AdminTable title="Achievements CRUD source" rows={achievementsResult.data ?? []} />
            <AdminTable title="Challenge trades" rows={challengeTradesResult.data ?? []} />
          </section>

          <section className="mt-8 grid gap-6 xl:grid-cols-2">
            <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
              <h2 className="text-xl font-black">Market API health</h2>
              <p className="mt-3 text-sm font-semibold text-zinc-400">
                Finnhub/Yahoo news check:{" "}
                {newsResult.error ? "degraded" : `${newsResult.data.length} items returned`}
              </p>
            </section>
            <AdminTable title="Admin audit log" rows={auditResult.data ?? []} />
          </section>
        </AppContent>
      </div>
    </main>
  );
}

function AdminTable({
  rows,
  title,
}: {
  rows: Array<Record<string, unknown>>;
  title: string;
}) {
  const keys = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>())
  ).slice(0, 6);

  return (
    <section className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.04]">
      <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3">
        <h2 className="text-sm font-black uppercase tracking-[0.14em] text-zinc-300">
          {title}
        </h2>
        <p className="text-xs font-black text-zinc-500">{rows.length} rows</p>
      </div>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="bg-black/20 text-zinc-500">
              <tr>
                {keys.map((key) => (
                  <th className="px-4 py-3 font-black uppercase tracking-[0.12em]" key={key}>
                    {key}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {rows.map((row, index) => (
                <tr className="text-zinc-300" key={index}>
                  {keys.map((key) => (
                    <td className="max-w-[220px] truncate px-4 py-3 font-semibold" key={key}>
                      {String(row[key] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="p-4 text-sm font-semibold text-zinc-500">
          No rows available. Confirm the MVP SQL has been run.
        </p>
      )}
    </section>
  );
}
