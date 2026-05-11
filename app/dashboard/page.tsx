import { logout } from "@/app/auth/actions";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import Link from "next/link";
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

type PortfolioHistoryPoint = {
  cash_balance: number | null;
  recorded_on: string | null;
  total_value: number | null;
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

type HistoryRange = "1m" | "3m" | "1y" | "all" | "custom";

const historyRanges: { label: string; value: HistoryRange }[] = [
  { label: "1M", value: "1m" },
  { label: "3M", value: "3m" },
  { label: "1YR", value: "1y" },
  { label: "All", value: "all" },
  { label: "Custom", value: "custom" },
];

function getHistoryStartDate(range: HistoryRange) {
  const date = new Date();

  if (range === "1m") {
    date.setMonth(date.getMonth() - 1);
  }

  if (range === "3m") {
    date.setMonth(date.getMonth() - 3);
  }

  if (range === "1y") {
    date.setFullYear(date.getFullYear() - 1);
  }

  if (range === "all" || range === "custom") {
    return null;
  }

  return date.toISOString().slice(0, 10);
}

function getChartPath(points: PortfolioHistoryPoint[]) {
  if (!points.length) {
    return "";
  }

  const width = 640;
  const height = 180;
  const padding = 14;
  const values = points.map((point) => Number(point.total_value ?? 0));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = Math.max(max - min, 1);
  const usableWidth = width - padding * 2;
  const usableHeight = height - padding * 2;

  return points
    .map((point, index) => {
      const value = Number(point.total_value ?? 0);
      const x =
        points.length === 1
          ? width / 2
          : padding + (index / (points.length - 1)) * usableWidth;
      const y = padding + (1 - (value - min) / spread) * usableHeight;

      return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

function getChartFillPath(linePath: string) {
  if (!linePath) {
    return "";
  }

  return `${linePath} L 626 180 L 14 180 Z`;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: Promise<{ range?: string }>;
}) {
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

  const resolvedSearchParams = await searchParams;
  const selectedRange = historyRanges.some(
    (range) => range.value === resolvedSearchParams?.range
  )
    ? (resolvedSearchParams?.range as HistoryRange)
    : "all";
  const historyStartDate = getHistoryStartDate(selectedRange);

  const [
    profileResult,
    portfolioResult,
    portfolioHistoryResult,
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
    historyStartDate
      ? supabase
          .from("portfolio_history")
          .select("recorded_on,total_value,cash_balance")
          .eq("user_id", user.id)
          .gte("recorded_on", historyStartDate)
          .order("recorded_on", { ascending: true })
      : supabase
          .from("portfolio_history")
          .select("recorded_on,total_value,cash_balance")
          .eq("user_id", user.id)
          .order("recorded_on", { ascending: true }),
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
  const portfolioHistory = (portfolioHistoryResult.data ??
    []) as PortfolioHistoryPoint[];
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
  const chartPoints = portfolioHistory.length
    ? portfolioHistory
    : [
        {
          cash_balance: cashBalance,
          recorded_on: new Date().toISOString().slice(0, 10),
          total_value: portfolioValue,
        },
      ];
  const chartPath = getChartPath(chartPoints);
  const chartFillPath = getChartFillPath(chartPath);
  const setupErrors = [
    profileResult.error?.message,
    portfolioResult.error?.message,
    portfolioHistoryResult.error?.message,
    holdingsListResult.error?.message,
    tradesResult.error?.message,
    watchlistCountResult.error?.message,
    achievementsResult.error?.message,
    userAchievementsResult.error?.message,
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-[#0B1426] text-white font-bold">
      <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
        <aside className="hidden border-r border-white/10 bg-white/[0.04] p-6 lg:block">
          <p className="text-lg font-semibold">StockZeo</p>
          <nav className="mt-8 space-y-3 text-sm text-zinc-400">
            <p className="rounded-xl bg-white/10 px-4 py-3 text-white">
              Dashboard
            </p>
            <Link
              className="block rounded-xl px-4 py-3 hover:bg-white/10 hover:text-white"
              href="/trade"
            >
              Trade
            </Link>
            <p className="px-4 py-3">Challenges</p>
            <p className="px-4 py-3">Portfolio</p>
            <p className="px-4 py-3">Activity</p>
            <p className="px-4 py-3">Settings</p>
          </nav>
        </aside>

        <div className="px-5 py-6 sm:px-8 lg:px-10">
          <header className="flex items-center justify-between gap-4">
            <div>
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
                <p className="text-xs font-semibold tracking-widest text-zinc-500">
                  Balance
                </p>
                <p className="mt-2 text-7xl font-semibold tracking-tight">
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

                <div className="mt-7 max-w-3xl rounded-2xl border border-white/10 bg-[#111827]/80 p-4 shadow-[0_16px_50px_rgba(0,0,0,0.18)]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Portfolio balance over time
                      </p>
                      <p className="mt-1 text-xs font-medium text-zinc-500">
                        {chartPoints.length} database point
                        {chartPoints.length === 1 ? "" : "s"}
                      </p>
                    </div>
                    <div className="flex rounded-full bg-black/20 p-1">
                      {historyRanges.map((range) => (
                        <a
                          className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                            selectedRange === range.value
                              ? "bg-violet-400 text-black"
                              : "text-zinc-400 hover:text-white"
                          }`}
                          href={`/dashboard?range=${range.value}`}
                          key={range.value}
                        >
                          {range.label}
                        </a>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 h-48 overflow-hidden rounded-xl ">
                    <svg
                      aria-label="Portfolio balance chart"
                      className="h-full w-full"
                      preserveAspectRatio="none"
                      role="img"
                      viewBox="0 0 640 180"
                    >
                      <defs>
                        <linearGradient
                          id="portfolioChartFill"
                          x1="0"
                          x2="0"
                          y1="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#34d399"
                            stopOpacity="0.28"
                          />
                          <stop
                            offset="100%"
                            stopColor="#34d399"
                            stopOpacity="0"
                          />
                        </linearGradient>
                      </defs>
                      {[40, 80, 120, 160].map((y) => (
                        <line
                          key={y}
                          stroke="rgba(255,255,255,0.06)"
                          strokeWidth="1"
                          x1="0"
                          x2="640"
                          y1={y}
                          y2={y}
                        />
                      ))}
                      {chartFillPath ? (
                        <path d={chartFillPath} fill="url(#portfolioChartFill)" />
                      ) : null}
                      {chartPath ? (
                        <path
                          d={chartPath}
                          fill="none"
                          stroke="#34d399"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="4"
                        />
                      ) : null}
                    </svg>
                  </div>
                </div>
              </section>

              <section className="mt-8 grid max-w-[600px] max-h-[600px] grid-cols-4 gap-2.5 sm:gap-3">
                <form action="/api/portfolio/deposit" method="post">
                  <input name="amount" type="hidden" value="10000" />
                  <button
                    className="flex h-[104px] w-full flex-col items-start justify-between rounded-[9px] border border-[#242b3f] bg-[#181d2d] px-4 py-[17px] text-left shadow-[0_10px_30px_rgba(0,0,0,0.18)] transition duration-200 hover:border-white/15 hover:bg-[#1b2235]"
                    type="submit"
                  >
                    <span className="text-base font-semibold text-violet-300">
                      +
                    </span>
                    <span className="block text-[16px] font-bold leading-none text-white">
                      Deposit
                    </span>
                  </button>
                </form>
                <Link
                  className="flex h-[104px] flex-col items-start justify-between rounded-[9px] border border-[#242b3f] bg-[#181d2d] px-4 py-[17px] text-left shadow-[0_10px_30px_rgba(0,0,0,0.18)] transition duration-200 hover:border-white/15 hover:bg-[#1b2235]"
                  href="/trade"
                >
                  <span className="text-base font-semibold text-indigo-300">
                    &lt;&gt;
                  </span>
                  <span className="block text-[16px] font-bold leading-none text-white">
                    Trade
                  </span>
                </Link>
                {[
                  { color: "text-emerald-300", icon: "$", label: "Withdraw" },
                  { color: "text-red-300", icon: "H", label: "History" },
                ].map((action) => (
                  <button
                    className="flex h-[104px] flex-col items-start justify-between rounded-[9px] border border-[#242b3f] bg-[#181d2d] px-4 py-[17px] text-left shadow-[0_10px_30px_rgba(0,0,0,0.18)] transition duration-200 hover:border-white/15 hover:bg-[#1b2235]"
                    key={action.label}
                    type="button"
                  >
                    <span className={`text-base font-semibold ${action.color}`}>
                      {action.icon}
                    </span>
                    <span className="block text-[16px] font-bold leading-none text-white">
                      {action.label}
                    </span>
                  </button>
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
