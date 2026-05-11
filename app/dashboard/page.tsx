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
  daily_change_amount: number | null;
  daily_change_percent: number | null;
  realized_gain_loss: number | null;
  starting_balance: number | null;
  total_value: number | null;
  unrealized_gain_loss: number | null;
};

type Holding = {
  average_cost: number | null;
  company_name: string | null;
  current_price: number | null;
  daily_change_percent: number | null;
  id: number;
  quantity: number | null;
  symbol: string | null;
};

type Trade = {
  created_at: string | null;
  id: number;
  price: number | null;
  quantity: number | null;
  side: string | null;
  symbol: string | null;
  total_amount: number | null;
};

type AchievementDefinition = {
  description: string | null;
  display_order: number | null;
  icon: string | null;
  id: number;
  name: string | null;
};

type UserAchievement = {
  achievement_id: number | null;
  achieved_at: string | null;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    style: "currency",
  }).format(value);
}

function formatPercent(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function getHoldingValue(holding: Holding) {
  return Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0);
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
    holdingsListResult,
    tradesResult,
    watchlistCountResult,
    achievementsResult,
    userAchievementsResult,
  ] = await Promise.all([
    supabase
      .from("users")
      .select('"First Name","Last Name",email,age,role')
      .eq("auth_user_id", user.id)
      .maybeSingle(),
    supabase
      .from("portfolios")
      .select(
        "cash_balance,starting_balance,total_value,daily_change_amount,daily_change_percent,unrealized_gain_loss,realized_gain_loss"
      )
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("holdings")
      .select(
        "id,symbol,company_name,quantity,average_cost,current_price,daily_change_percent"
      )
      .eq("user_id", user.id)
      .order("symbol", { ascending: true }),
    supabase
      .from("trades")
      .select("id,symbol,side,quantity,price,total_amount,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("watchlist_items")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("achievements")
      .select("id,name,description,icon,display_order")
      .order("display_order", { ascending: true })
      .limit(4),
    supabase
      .from("user_achievements")
      .select("achievement_id,achieved_at")
      .eq("user_id", user.id),
  ]);

  const profile = profileResult.data as UserProfile | null;
  const portfolio = portfolioResult.data as Portfolio | null;
  const holdings = (holdingsListResult.data ?? []) as Holding[];
  const trades = (tradesResult.data ?? []) as Trade[];
  const achievements = (achievementsResult.data ??
    []) as AchievementDefinition[];
  const userAchievements = (userAchievementsResult.data ??
    []) as UserAchievement[];
  const unlockedAchievements = new Map(
    userAchievements
      .filter((achievement) => achievement.achievement_id !== null)
      .map((achievement) => [
        achievement.achievement_id as number,
        achievement.achieved_at,
      ])
  );
  const firstName =
    profile?.["First Name"] ||
    (typeof user.user_metadata.first_name === "string"
      ? user.user_metadata.first_name
      : "");
  const cashBalance = Number(portfolio?.cash_balance ?? 0);
  const startingBalance = Number(portfolio?.starting_balance ?? 100000);
  const holdingsValue = holdings.reduce(
    (total, holding) => total + getHoldingValue(holding),
    0
  );
  const portfolioValue = Number(
    portfolio?.total_value ?? cashBalance + holdingsValue
  );
  const dailyChangeAmount = Number(portfolio?.daily_change_amount ?? 0);
  const dailyChangePercent = Number(portfolio?.daily_change_percent ?? 0);
  const totalGain =
    Number(portfolio?.realized_gain_loss ?? 0) +
    Number(portfolio?.unrealized_gain_loss ?? portfolioValue - startingBalance);
  const watchlistCount = watchlistCountResult.count ?? 0;
  const setupErrors = [
    profileResult.error?.message,
    portfolioResult.error?.message,
    holdingsListResult.error?.message,
    tradesResult.error?.message,
    watchlistCountResult.error?.message,
    achievementsResult.error?.message,
    userAchievementsResult.error?.message,
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-[#0B1426] text-white">
      <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
        <aside className="hidden border-r border-white/10 bg-white/[0.04] p-6 lg:block">
          <p className="text-lg font-semibold">Stockzeo</p>
          <div className="mt-8 h-12 rounded-xl border border-white/10 bg-white/10" />
          <nav className="mt-8 space-y-3 text-sm text-zinc-400">
            <p className="rounded-xl bg-white/10 px-4 py-3 text-white">
              Dashboard
            </p>
            <p className="px-4 py-3">Markets</p>
            <p className="px-4 py-3">Portfolio</p>
            <p className="px-4 py-3">Activity</p>
          </nav>
        </aside>

        <div className="px-5 py-6 sm:px-8 lg:px-10">
          <header className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-emerald-300">Welcome back</p>
              <h1 className="text-2xl font-semibold tracking-tight">
                {firstName || "Trader"}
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

          <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_280px]">
            <section>
              <div className="max-w-sm rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-zinc-500">
                Search markets, assets, or symbols
              </div>

              <section className="mt-8">
                <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
                  Current standing
                </p>
                <p className="mt-2 text-5xl font-semibold tracking-tight">
                  {formatCurrency(portfolioValue)}
                </p>
                <div
                  className={`mt-4 inline-flex rounded-xl px-4 py-2 text-sm font-medium ${
                    dailyChangeAmount >= 0
                      ? "bg-emerald-400/10 text-emerald-300"
                      : "bg-red-400/10 text-red-300"
                  }`}
                >
                  {dailyChangeAmount >= 0 ? "+" : ""}
                  {formatCurrency(dailyChangeAmount)}{" "}
                  {formatPercent(dailyChangePercent)} today
                </div>
              </section>

              <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Deposit", formatCurrency(cashBalance)],
                  ["Trade", `${holdings.length} holdings`],
                  ["Withdraw", formatCurrency(cashBalance)],
                  ["History", `${trades.length} recent`],
                ].map(([label, detail]) => (
                  <div
                    className="rounded-xl border border-white/10 bg-white/[0.05] p-4"
                    key={label}
                  >
                    <p className="text-sm font-semibold">{label}</p>
                    <p className="mt-5 text-xs text-zinc-500">{detail}</p>
                  </div>
                ))}
              </section>

              <section className="mt-8 grid gap-6 lg:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold">My Holdings</h2>
                    <p className="text-xs font-semibold text-indigo-300">
                      {holdings.length} total
                    </p>
                  </div>
                  <div className="mt-4 space-y-3">
                    {holdings.length ? (
                      holdings.map((holding) => (
                        <article
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.05] p-4"
                          key={holding.id}
                        >
                          <div>
                            <p className="font-semibold">
                              {holding.symbol || "Unknown"}
                            </p>
                            <p className="text-xs text-zinc-500">
                              {holding.company_name || "No company name"}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold">
                              {formatCurrency(getHoldingValue(holding))}
                            </p>
                            <p
                              className={`text-xs ${
                                Number(holding.daily_change_percent ?? 0) >= 0
                                  ? "text-emerald-300"
                                  : "text-red-300"
                              }`}
                            >
                              {formatPercent(
                                Number(holding.daily_change_percent ?? 0)
                              )}
                            </p>
                          </div>
                        </article>
                      ))
                    ) : (
                      <div className="rounded-xl border border-dashed border-white/10 p-6 text-sm text-zinc-500">
                        No holdings in the database yet.
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold">Recent Activity</h2>
                    <p className="text-xs font-semibold text-indigo-300">
                      Export CSV
                    </p>
                  </div>
                  <div className="mt-4 space-y-3">
                    {trades.length ? (
                      trades.map((trade) => (
                        <article
                          className="rounded-xl border border-white/10 bg-white/[0.05] p-4"
                          key={trade.id}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="font-semibold">
                                {trade.side === "sell" ? "Sold" : "Bought"}{" "}
                                {Number(trade.quantity ?? 0)} shares of{" "}
                                {trade.symbol}
                              </p>
                              <p className="text-xs text-zinc-500">
                                Executed at {formatCurrency(Number(trade.price ?? 0))}
                              </p>
                            </div>
                            <div className="text-right">
                              <p
                                className={`font-semibold ${
                                  trade.side === "sell"
                                    ? "text-emerald-300"
                                    : "text-zinc-200"
                                }`}
                              >
                                {trade.side === "sell" ? "+" : "-"}
                                {formatCurrency(Number(trade.total_amount ?? 0))}
                              </p>
                              <p className="text-xs text-zinc-500">
                                {trade.created_at
                                  ? new Date(trade.created_at).toLocaleDateString()
                                  : "No date"}
                              </p>
                            </div>
                          </div>
                        </article>
                      ))
                    ) : (
                      <div className="rounded-xl border border-dashed border-white/10 p-6 text-sm text-zinc-500">
                        No trades in the database yet.
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </section>

            <aside className="space-y-6">
              <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
                <h2 className="text-lg font-semibold">Achievements</h2>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  {achievements.length ? (
                    achievements.map((achievement) => {
                      const unlockedAt = unlockedAchievements.get(
                        achievement.id
                      );

                      return (
                        <article
                          className={`rounded-xl p-4 text-center ${
                            unlockedAt
                              ? "bg-white/[0.08]"
                              : "bg-white/[0.03] opacity-60"
                          }`}
                          key={achievement.id}
                        >
                          <p className="text-2xl">{achievement.icon || "*"}</p>
                          <p className="mt-3 text-sm font-semibold">
                            {achievement.name || "Achievement"}
                          </p>
                          <p className="mt-1 text-xs text-zinc-500">
                            {unlockedAt
                              ? new Date(unlockedAt).toLocaleDateString()
                              : achievement.description || "Locked"}
                          </p>
                        </article>
                      );
                    })
                  ) : (
                    <p className="col-span-2 text-sm text-zinc-500">
                      No achievements unlocked yet.
                    </p>
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
                <h2 className="text-lg font-semibold">My Account</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="text-zinc-500">Email</dt>
                    <dd className="break-all text-zinc-200">
                      {profile?.email || user.email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Watchlist</dt>
                    <dd className="text-zinc-200">{watchlistCount} symbols</dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500">Total gain/loss</dt>
                    <dd
                      className={
                        totalGain >= 0 ? "text-emerald-300" : "text-red-300"
                      }
                    >
                      {totalGain >= 0 ? "+" : ""}
                      {formatCurrency(totalGain)}
                    </dd>
                  </div>
                </dl>
              </section>
            </aside>
          </div>
        </div>

        {setupErrors.length ? (
          <section className="mx-5 mb-6 rounded-2xl border border-yellow-400/20 bg-yellow-400/10 p-5 text-sm text-yellow-100 lg:col-span-2">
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
