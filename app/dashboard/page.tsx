import { logout } from "@/app/auth/actions";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

type UserProfile = {
  "First Name": string | null;
  "Last Name": string | null;
  age: number | null;
  email: string | null;
  role: string | null;
};

type Portfolio = {
  cash_balance: number | null;
  starting_balance: number | null;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    style: "currency",
  }).format(value);
}

export default async function DashboardPage() {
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

  const [
    profileResult,
    portfolioResult,
    holdingsResult,
    tradesResult,
    watchlistResult,
  ] = await Promise.all([
    supabase
      .from("users")
      .select('"First Name","Last Name",email,age,role')
      .eq("auth_user_id", user.id)
      .maybeSingle(),
    supabase
      .from("portfolios")
      .select("cash_balance,starting_balance")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("holdings")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("trades")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("watchlist_items")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
  ]);

  const profile = profileResult.data as UserProfile | null;
  const portfolio = portfolioResult.data as Portfolio | null;
  const firstName =
    profile?.["First Name"] ||
    (typeof user.user_metadata.first_name === "string"
      ? user.user_metadata.first_name
      : "");
  const cashBalance = Number(portfolio?.cash_balance ?? 0);
  const startingBalance = Number(portfolio?.starting_balance ?? 100000);
  const totalGain = cashBalance - startingBalance;
  const holdingsCount = holdingsResult.count ?? 0;
  const tradesCount = tradesResult.count ?? 0;
  const watchlistCount = watchlistResult.count ?? 0;
  const setupErrors = [
    profileResult.error?.message,
    portfolioResult.error?.message,
    holdingsResult.error?.message,
    tradesResult.error?.message,
    watchlistResult.error?.message,
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-[#070b14] px-5 py-6 text-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <header className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-emerald-300">Stockzeo</p>
            <h1 className="text-2xl font-semibold tracking-tight">
              Welcome{firstName ? `, ${firstName}` : ""}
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

        <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
            Portfolio balance
          </p>
          <p className="mt-3 text-4xl font-semibold">
            {formatCurrency(cashBalance)}
          </p>
          <p
            className={`mt-2 text-sm ${
              totalGain >= 0 ? "text-emerald-300" : "text-red-300"
            }`}
          >
            {totalGain >= 0 ? "+" : ""}
            {formatCurrency(totalGain)} all time
          </p>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <p className="text-sm text-zinc-400">Buying power</p>
            <p className="mt-3 text-2xl font-semibold">
              {formatCurrency(cashBalance)}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <p className="text-sm text-zinc-400">Holdings</p>
            <p className="mt-3 text-2xl font-semibold">{holdingsCount}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <p className="text-sm text-zinc-400">Watchlist</p>
            <p className="mt-3 text-2xl font-semibold">{watchlistCount}</p>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold">Recent activity</h2>
              <span className="text-sm text-zinc-500">
                {tradesCount ? `${tradesCount} trades` : "No trades yet"}
              </span>
            </div>
            <div className="mt-6 rounded-xl border border-dashed border-white/10 p-6 text-sm text-zinc-400">
              Your trades will show up here once we add the trading engine.
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <h2 className="text-lg font-semibold">Account</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-zinc-500">Email</dt>
                <dd className="break-all text-zinc-200">
                  {profile?.email || user.email}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Role</dt>
                <dd className="text-zinc-200">{profile?.role || "user"}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">User ID</dt>
                <dd className="break-all font-mono text-xs text-zinc-300">
                  {user.id}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {setupErrors.length ? (
          <section className="rounded-2xl border border-yellow-400/20 bg-yellow-400/10 p-5 text-sm text-yellow-100">
            <p className="font-semibold">Supabase setup still needed</p>
            <p className="mt-2 text-yellow-100/80">
              The dashboard is connected, but one or more tables/policies are
              missing. Create the tables and RLS policies from the steps below.
            </p>
          </section>
        ) : null}
      </div>
    </main>
  );
}
