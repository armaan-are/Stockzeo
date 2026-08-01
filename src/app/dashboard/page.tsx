import { logout } from "@/app/auth/actions";
import AddCashButton from "@/components/add-cash-button";
import AppSidebar from "@/components/app-sidebar";
import CashOutButton from "@/components/cash-out-button";
import { ContentContainer } from "@/components/content-container";
import DashboardMoversCard from "@/components/dashboard-movers-card";
import DashboardPerformanceRefresh from "@/components/dashboard-performance-refresh";
import GuestImportPrompt from "@/components/guest-import-prompt";
import { ChallengeIcon, getAchievementIconKey } from "@/components/challenge-icon";
import OnboardingModal from "@/components/onboarding-modal";
import PerformanceChart from "@/components/performance-chart";
import StockSearchBar from "@/components/stock-search-bar";
import WithdrawButton from "@/components/withdraw-button";
import { getCompanyProfile } from "@/lib/market/finnhub";
import { getDailyMarketSnapshot } from "@/lib/market/daily-snapshot";
import { getMarketClosureNotice } from "@/lib/market/market-session";
import {
  buildPortfolioMarketChartPoints,
  type PortfolioChartRange,
} from "@/lib/market/portfolio-chart";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { refreshPortfolioMarketSnapshot } from "@/lib/trading/portfolio-refresh";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

type UserProfile = {
  "First Name": string | null;
  "Last Name": string | null;
  age: number | null;
  email: string | null;
  has_completed_onboarding: boolean | null;
  role: string | null;
};

type Portfolio = {
  cash_balance: number | null;
  daily_change_amount: number | null;
  daily_change_percent: number | null;
  net_contributions: number | null;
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
  slug: string | null;
};

type UserAchievement = {
  achievement_id: number | null;
  achieved_at: string | null;
};

type DashboardChallenge = {
  id: number;
  cash_balance: number | null;
  challenge_id: number | null;
  realized_gain_loss: number | null;
  starting_cash: number | null;
  total_value: number | null;
};

type DashboardChallengeDefinition = {
  id: number;
  icon_key: string | null;
  objective_amount: number | null;
  rules: Record<string, unknown> | null;
  slug: string | null;
  title: string | null;
};

type DashboardChallengeRank = {
  challenge_id: number;
  rank: number;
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

function getGreeting() {
  const formatter = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    hour12: false,
    timeZone: "America/New_York",
  });
  const hour = Number(formatter.format(new Date()));

  if (hour < 12) {
    return "Good Morning";
  }

  if (hour < 18) {
    return "Good Afternoon";
  }

  return "Good Evening";
}

function getHoldingValue(holding: Holding) {
  return Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0);
}

function toDashboardMoney(value: number) {
  return Number(value.toFixed(2));
}

type HistoryRange = PortfolioChartRange;

const historyRanges: { label: string; value: HistoryRange }[] = [
  { label: "1D", value: "1d" },
  { label: "5D", value: "5d" },
  { label: "1W", value: "1w" },
  { label: "1M", value: "1m" },
  { label: "3M", value: "3m" },
  { label: "1YR", value: "1y" },
  { label: "All", value: "all" },
  { label: "Custom", value: "custom" },
];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: Promise<{
    authError?: string;
    authStatus?: string;
    from?: string;
    mode?: string;
    range?: string;
    to?: string;
  }>;
}) {
  const resolvedSearchParams = await searchParams;
  if (!hasSupabaseConfig()) {
    redirect("/");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const selectedRange = historyRanges.some(
    (range) => range.value === resolvedSearchParams?.range
  )
    ? (resolvedSearchParams?.range as HistoryRange)
    : "1d";
  const nowTimestamp = new Date().getTime();
  const defaultCustomTo = new Date(nowTimestamp).toISOString().slice(0, 10);
  const defaultCustomFromDate = new Date(nowTimestamp);
  defaultCustomFromDate.setMonth(defaultCustomFromDate.getMonth() - 1);
  const defaultCustomFrom = defaultCustomFromDate.toISOString().slice(0, 10);
  const customFrom = /^\d{4}-\d{2}-\d{2}$/.test(resolvedSearchParams?.from ?? "")
    ? resolvedSearchParams?.from as string
    : defaultCustomFrom;
  const customTo = /^\d{4}-\d{2}-\d{2}$/.test(resolvedSearchParams?.to ?? "")
    ? resolvedSearchParams?.to as string
    : defaultCustomTo;
  const customFromTimestamp = new Date(`${customFrom}T00:00:00`).getTime();
  const customToTimestamp = new Date(`${customTo}T23:59:59`).getTime();

  const [
    profileResult,
    portfolioResult,
    holdingsListResult,
    tradesResult,
    chartTradesResult,
    achievementsResult,
    userAchievementsResult,
    challengeAccountsResult,
    challengeDefinitionsResult,
    challengeRanksResult,
  ] = await Promise.all([
    supabase
      .from("users")
      .select('"First Name","Last Name",email,age,role,has_completed_onboarding')
      .eq("auth_user_id", user.id)
      .maybeSingle(),
    supabase
      .from("portfolios")
      .select(
        "cash_balance,starting_balance,total_value,daily_change_amount,daily_change_percent,unrealized_gain_loss,realized_gain_loss,net_contributions"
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
      .from("trades")
      .select("id,symbol,side,quantity,price,total_amount,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("achievements")
      .select("id,slug,name,description,icon,display_order")
      .order("display_order", { ascending: true })
      .limit(4),
    supabase
      .from("user_achievements")
      .select("achievement_id,achieved_at")
      .eq("user_id", user.id),
    supabase
      .from("challenge_accounts")
      .select("id,challenge_id,cash_balance,starting_cash,total_value,realized_gain_loss")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(3),
    supabase
      .from("challenge_definitions")
      .select("id,slug,title,icon_key,objective_amount,rules")
      .eq("is_active", true),
    supabase
      .from("challenge_leaderboard_cache")
      .select("challenge_id,rank")
      .eq("user_id", user.id),
  ]);

  const profile = profileResult.data as UserProfile | null;
  let portfolio = portfolioResult.data as Portfolio | null;
  let holdings = (holdingsListResult.data ?? []) as Holding[];
  const trades = (tradesResult.data ?? []) as Trade[];
  const chartTrades = (chartTradesResult.data ?? []) as Trade[];
  const achievements = (achievementsResult.data ??
    []) as AchievementDefinition[];
  const userAchievements = (userAchievementsResult.data ??
    []) as UserAchievement[];
  const dashboardChallenges = (challengeAccountsResult.data ?? []) as DashboardChallenge[];
  const challengeDefinitions = new Map(
    ((challengeDefinitionsResult.data ?? []) as DashboardChallengeDefinition[]).map(
      (challenge) => [challenge.id, challenge]
    )
  );
  const challengeRanks = new Map(
    ((challengeRanksResult.data ?? []) as DashboardChallengeRank[]).map(
      (entry) => [entry.challenge_id, entry.rank]
    )
  );
  const hasSetupErrors = [
    profileResult.error,
    portfolioResult.error,
    holdingsListResult.error,
    tradesResult.error,
    chartTradesResult.error,
    achievementsResult.error,
    userAchievementsResult.error,
    challengeAccountsResult.error,
    challengeDefinitionsResult.error,
    challengeRanksResult.error,
  ].some(Boolean);

  if (!hasSetupErrors) {
    const refreshedSnapshot = await refreshPortfolioMarketSnapshot({
      holdings,
      portfolio,
      supabase,
      userId: user.id,
    });

    holdings = refreshedSnapshot.holdings;
    portfolio = refreshedSnapshot.portfolio;
  }

  const dailyMarketSnapshot = await getDailyMarketSnapshot().catch(() => null);
  const dashboardMovers = [...(dailyMarketSnapshot?.stocks ?? [])]
    .sort((left, right) => right.changePercent - left.changePercent)
    .slice(0, 3);
  const holdingProfileResults = await Promise.allSettled(
    holdings
      .map((holding) => holding.symbol?.toUpperCase())
      .filter((symbol): symbol is string => Boolean(symbol))
      .map(async (symbol) => [symbol, await getCompanyProfile(symbol)] as const)
  );
  const holdingLogos = new Map(
    holdingProfileResults.flatMap((result) =>
      result.status === "fulfilled" && result.value[1].logo
        ? [[result.value[0], result.value[1].logo] as const]
        : []
    )
  );
  const unlockedAchievements = new Map(
    userAchievements
      .filter((achievement) => achievement.achievement_id !== null)
      .map((achievement) => [
        achievement.achievement_id as number,
        achievement.achieved_at,
      ])
  );
  const cashBalance = Number(portfolio?.cash_balance ?? 0);
  const holdingsValue = holdings.reduce(
    (total, holding) => total + getHoldingValue(holding),
    0
  );
  const portfolioBalance = toDashboardMoney(holdingsValue);
  const accountBalance = toDashboardMoney(cashBalance + portfolioBalance);
  const dailyChangeAmount = Number(portfolio?.daily_change_amount ?? 0);
  const dailyChangePercent = Number(portfolio?.daily_change_percent ?? 0);
  const sortedHoldings = [...holdings].sort(
    (left, right) => getHoldingValue(right) - getHoldingValue(left)
  );
  const biggestHolding = sortedHoldings[0];
  const chartPoints = await buildPortfolioMarketChartPoints({
    fromTimestamp: selectedRange === "custom" ? customFromTimestamp : undefined,
    holdings,
    nowTimestamp,
    range: selectedRange,
    toTimestamp: selectedRange === "custom" ? customToTimestamp : undefined,
    trades: chartTrades,
  });
  const chartFirstPoint = chartPoints[0];
  const chartLastPoint = chartPoints.at(-1);
  const marketClosureNotice =
    chartFirstPoint && chartLastPoint
      ? getMarketClosureNotice(chartFirstPoint.timestamp, chartLastPoint.timestamp)
      : null;
  const visibleUnlockedAchievementCount = Math.min(
    unlockedAchievements.size,
    achievements.length
  );
  const collectibleProgressPercent =
    achievements.length > 0
      ? (visibleUnlockedAchievementCount / achievements.length) * 100
      : 0;
  const firstName = profile?.["First Name"]?.trim();
  const shouldShowOnboarding = profile?.has_completed_onboarding === false;
  const greeting = getGreeting();
  const setupErrors = [
    profileResult.error?.message,
    portfolioResult.error?.message,
    holdingsListResult.error?.message,
    tradesResult.error?.message,
    chartTradesResult.error?.message,
    achievementsResult.error?.message,
    userAchievementsResult.error?.message,
    challengeAccountsResult.error?.message,
    challengeDefinitionsResult.error?.message,
    challengeRanksResult.error?.message,
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-[#0B1426] text-white font-bold">
      <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
        <AppSidebar current="dashboard" />

        <div className="min-w-0">
          <ContentContainer className="pb-28 pt-6 lg:pb-6">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                {greeting}
                {firstName ? `, ${firstName}` : ""}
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

          <GuestImportPrompt />

          <div className="mt-6">
            <StockSearchBar />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)]">
            <section>
              <section className="py-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-bold">My Performance</h2>
                    <DashboardPerformanceRefresh />
                  </div>
                  {Number(portfolio?.net_contributions ?? 0) > 0 ? (
                    <div>
                      <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                        Virtual cash added
                      </p>
                      <p className="mt-2 text-2xl font-black text-[#71717C]">
                        {formatCurrency(Number(portfolio?.net_contributions ?? 0))}
                      </p>
                    </div>
                  ) : null}
                  <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
                    {historyRanges.map((range) => (
                      <Link
                        className={`flex min-h-10 min-w-12 shrink-0 items-center justify-center rounded-[10px] border px-3 py-2 text-[11px] font-extrabold transition ${
                          selectedRange === range.value
                            ? "border-[#22c55e]/40 bg-[#22c55e]/15 text-[#22c55e]"
                            : "border-white/[0.07] text-[#7F8A9F] hover:border-white/15 hover:text-white"
                        }`}
                        href={`/dashboard?range=${range.value}`}
                        key={range.value}
                        prefetch={false}
                        scroll={false}
                      >
                        {range.label}
                      </Link>
                    ))}
                  </div>
                </div>

                {selectedRange === "custom" ? (
                  <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" method="get">
                    <input name="range" type="hidden" value="custom" />
                    <label className="text-xs font-black text-zinc-500">
                      From
                      <input className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white" defaultValue={customFrom} max={customTo} name="from" required type="date" />
                    </label>
                    <label className="text-xs font-black text-zinc-500">
                      To
                      <input className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white" defaultValue={customTo} max={defaultCustomTo} min={customFrom} name="to" required type="date" />
                    </label>
                    <button className="min-h-10 rounded-xl bg-[#22c55e] px-4 py-2 text-sm font-black text-[#07101F]" type="submit">
                      Apply dates
                    </button>
                  </form>
                ) : null}

                <PerformanceChart
                  ariaLabel="Portfolio balance chart"
                  className="mt-4 h-[315px] overflow-hidden border-y border-white/10 bg-black/10"
                  compressTime
                  fillColor="#22c55e"
                  gradientId="dashboardPerformanceFill"
                  lineColor="#22c55e"
                  nativeMobileStyle
                  points={chartPoints.map((point) => ({
                    timestamp: point.timestamp,
                    value: point.total_value,
                  }))}
                  preserveAspectRatio="none"
                  range={selectedRange}
                />
                {marketClosureNotice ? (
                  <p className="mt-3 text-xs font-medium text-zinc-400">
                    {marketClosureNotice}
                  </p>
                ) : null}
              </section>

              <section className="py-8">
                <h2 className="text-2xl font-bold">Securities Balance</h2>
                <div className="mt-1 flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="mt-2 text-5xl font-semibold tracking-tight text-[#22c55e]/60 sm:text-6xl">
                      {formatCurrency(portfolioBalance)}
                    </p>
                  </div>
                  <div
                    className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${
                      dailyChangeAmount >= 0
                        ? "bg-[#22c55e]/10 text-[#22c55e]"
                        : "bg-red-400/10 text-red-300"
                    }`}
                  >
                    <Image
                      alt=""
                      aria-hidden="true"
                      className="h-8 w-8 [image-rendering:pixelated]"
                      height={32}
                      src={
                        dailyChangeAmount >= 0
                          ? "/icons/stockzeo-pixel/context-gain.png"
                          : "/icons/stockzeo-pixel/context-loss.png"
                      }
                      unoptimized
                      width={32}
                    />
                    {dailyChangeAmount >= 0 ? "+" : ""}
                    {formatCurrency(dailyChangeAmount)}{" "}
                    {formatPercent(dailyChangePercent)}
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                      Cash
                    </p>
                    <p className="mt-2 text-2xl font-black text-[#71717C]">
                      {formatCurrency(cashBalance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                      Total account
                    </p>
                    <p className="mt-2 text-2xl font-black text-[#71717C]">
                      {formatCurrency(accountBalance)}
                    </p>
                  </div>
                </div>
              </section>

              <section className="py-8">
                <h2 className="text-2xl font-bold">Quick Actions</h2>
                <div className="mt-5 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
                  <AddCashButton />
                  <Link
                    className="flex aspect-square flex-col items-start justify-between rounded-[15px] bg-[#181d2d] p-5 text-left transition duration-200 hover:bg-[#1f2638]"
                    href="/trade"
                  >
                    <Image
                      alt=""
                      aria-hidden="true"
                      className="h-12 w-12 [image-rendering:pixelated]"
                      height={48}
                      src="/icons/stockzeo-pixel/action-trade.png"
                      unoptimized
                      width={48}
                    />
                    <span className="block text-xl font-black leading-none text-white">
                      Trade
                    </span>
                  </Link>
                  <WithdrawButton holdings={holdings} />
                  <Link
                    className="flex aspect-square flex-col items-start justify-between rounded-[15px] bg-[#181d2d] p-5 text-left transition duration-200 hover:bg-[#1f2638]"
                    href="/account#transaction-history"
                  >
                    <Image
                      alt=""
                      aria-hidden="true"
                      className="h-12 w-12 [image-rendering:pixelated]"
                      height={48}
                      src="/icons/stockzeo-pixel/action-history.png"
                      unoptimized
                      width={48}
                    />
                    <span className="block text-xl font-black leading-none text-white">
                      History
                    </span>
                  </Link>
                </div>
              </section>

              <section className="grid gap-6 py-8 lg:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-xl font-bold">Holdings preview</h2>
                    <p className="text-xs font-semibold text-[#579EBF]">
                      {holdings.length} total
                    </p>
                  </div>
                  <div className="mt-4 space-y-3">
                    {sortedHoldings.length ? (
                      sortedHoldings.slice(0, 4).map((holding) => {
                        const symbol = holding.symbol?.toUpperCase() || "";
                        const logoUrl = holdingLogos.get(symbol);

                        return (
                          <div
                            className="flex items-center justify-between gap-4 py-3 transition hover:bg-white/[0.03]"
                            key={holding.id}
                          >
                            <Link
                              className="flex min-w-0 items-center gap-3"
                              href={symbol ? `/trade/${symbol}` : "/trade"}
                            >
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[9px] bg-white">
                                {logoUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    alt=""
                                    className="h-full w-full object-contain p-1.5"
                                    src={logoUrl}
                                  />
                                ) : (
                                  <span className="text-xs font-black text-black">
                                    {(symbol || "?").slice(0, 2)}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold">{symbol || "Unknown"}</p>
                                <p className="truncate text-xs text-zinc-500">
                                  {holding.company_name || "No company name"}
                                </p>
                              </div>
                            </Link>
                            <div className="flex items-center gap-3 text-right">
                              {symbol ? (
                                <CashOutButton
                                  currentPrice={Number(holding.current_price ?? 0)}
                                  maxShares={Number(holding.quantity ?? 0)}
                                  symbol={symbol}
                                  variant="muted"
                                />
                              ) : null}
                              <div>
                              <p className="font-semibold">
                                {formatCurrency(getHoldingValue(holding))}
                              </p>
                              <p
                                className={`text-xs ${
                                  Number(holding.daily_change_percent ?? 0) >= 0
                                    ? "text-[#22c55e]"
                                    : "text-red-300"
                                }`}
                              >
                                {formatPercent(
                                  Number(holding.daily_change_percent ?? 0)
                                )}
                              </p>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <p className="py-4 text-sm text-zinc-500">
                        Bought stocks will appear here.
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-xl font-bold">Recent activity</h2>
                    <p className="text-xs font-semibold text-[#579EBF]">
                      Latest trades
                    </p>
                  </div>
                  <div className="mt-4 space-y-3">
                    {trades.length ? (
                      trades.map((trade) => (
                        <article
                          className="py-3"
                          key={trade.id}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="font-semibold">
                                {trade.side === "sell" ? "Sold" : "Bought"}{" "}
                                {Number(trade.quantity ?? 0)} {trade.symbol}
                              </p>
                              <p className="mt-1 text-xs text-zinc-500">
                                At {formatCurrency(Number(trade.price ?? 0))}
                              </p>
                            </div>
                            <div className="text-right">
                              <p
                                className={`font-semibold ${
                                  trade.side === "sell"
                                    ? "text-[#22c55e]"
                                    : "text-zinc-200"
                                }`}
                              >
                                {trade.side === "sell" ? "+" : "-"}
                                {formatCurrency(Number(trade.total_amount ?? 0))}
                              </p>
                              <p className="mt-1 text-xs text-zinc-500">
                                {trade.created_at
                                  ? new Date(trade.created_at).toLocaleDateString()
                                  : "No date"}
                              </p>
                            </div>
                          </div>
                        </article>
                      ))
                    ) : (
                      <p className="py-4 text-sm text-zinc-500">
                        Trades will appear after your first order.
                      </p>
                    )}
                  </div>
                </div>
              </section>

            </section>

            <aside className="min-w-0 self-start divide-y divide-white/10 rounded-2xl bg-[#191D2D] p-5 [&>section]:py-6 [&>section:first-child]:pt-0 [&>section:last-child]:pb-0">
              <section>
                <h2 className="text-lg font-semibold">Biggest holding</h2>
                {biggestHolding ? (
                  <Link
                    className="mt-4 flex items-center justify-between gap-4 rounded-xl p-4 transition hover:bg-white/[0.08]"
                    href={
                      biggestHolding.symbol
                        ? `/trade/${biggestHolding.symbol}`
                        : "/trade"
                    }
                  >
                    <span>
                      <span className="block text-lg font-black">
                        {biggestHolding.symbol || "Unknown"}
                      </span>
                      <span className="text-xs font-semibold text-zinc-500">
                        {biggestHolding.company_name || "No company name"}
                      </span>
                    </span>
                    <span className="text-right text-sm font-black">
                      {formatCurrency(getHoldingValue(biggestHolding))}
                    </span>
                  </Link>
                ) : (
                  <p className="mt-4 rounded-xl p-4 text-sm text-zinc-500">
                    No holdings yet.
                  </p>
                )}
              </section>

              <DashboardMoversCard movers={dashboardMovers} />

              <section>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">Challenges</h2>
                    <p className="mt-1 text-xs text-zinc-500">
                      Active mission balances and rank progression
                    </p>
                  </div>
                  <Link className="text-xs font-semibold text-[#22c55e]" href="/challenges">
                    Browse
                  </Link>
                </div>
                <div className="mt-4 space-y-3">
                  {dashboardChallenges.length ? (
                    dashboardChallenges.map((account) => {
                      const definition = challengeDefinitions.get(
                        Number(account.challenge_id)
                      );

                      if (!definition?.slug) return null;

                      const target = Number(
                        definition.objective_amount ??
                          (definition.rules?.minProfit as number | undefined) ??
                          0
                      );
                      const realized = Number(account.realized_gain_loss ?? 0);
                      const progress =
                        target > 0
                          ? Math.min(100, Math.max(0, (realized / target) * 100))
                          : 0;

                      return (
                        <article
                          className="rounded-2xl bg-white/[0.03] p-3"
                          key={account.id}
                        >
                          <div className="flex items-start gap-3">
                            <ChallengeIcon
                              className="h-10 w-10 shrink-0"
                              subject={definition}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold">
                                    {definition.title ?? "Challenge"}
                                  </p>
                                  <p className="mt-1 text-xs text-zinc-500">
                                    {formatCurrency(
                                      Number(
                                        account.total_value ??
                                          account.starting_cash ??
                                          0
                                      )
                                    )}{" "}
                                    equity
                                  </p>
                                </div>
                                <p className="shrink-0 text-[11px] font-semibold text-[#22c55e]">
                                  {challengeRanks.get(Number(account.challenge_id))
                                    ? `#${challengeRanks.get(Number(account.challenge_id))}`
                                    : "Active"}
                                </p>
                              </div>

                              <div className="mt-3">
                                <div className="flex justify-between text-[11px] text-zinc-500">
                                  <span>Progress</span>
                                  <span>{Math.round(progress)}%</span>
                                </div>
                                <div className="mt-2 h-1 overflow-hidden bg-white/10">
                                  <div
                                    className="h-full bg-[#22c55e]"
                                    style={{ width: `${progress}%` }}
                                  />
                                </div>
                              </div>

                              <Link
                                className="mt-3 inline-flex rounded-full border border-[#22c55e]/30 px-3 py-1.5 text-[11px] font-semibold text-[#22c55e] transition hover:bg-[#22c55e]/10"
                                href={`/challenges/${definition.slug}`}
                              >
                                Resume challenge
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  ) : (
                    <div className="rounded-2xl bg-white/[0.03] p-3 text-sm text-zinc-500">
                      <p>Enter a mission to track a separate challenge bankroll here.</p>
                      <Link className="mt-2 inline-flex text-[#22c55e]" href="/challenges">
                        Find a challenge
                      </Link>
                    </div>
                  )}
                </div>
              </section>

              <section>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Collectibles</h2>
                  <span className="text-xs text-[#22c55e]">
                    {visibleUnlockedAchievementCount}/{achievements.length}
                  </span>
                </div>
                <Link className="mt-4 inline-flex text-xs font-semibold text-[#22c55e]" href="/achievements">
                  View all achievements
                </Link>
                <div className="mt-4 h-1 overflow-hidden bg-white/10">
                  <div
                    className="h-full bg-[#22c55e]"
                    style={{ width: `${collectibleProgressPercent}%` }}
                  />
                </div>
                <div className="mt-4 space-y-3">
                  {achievements.length ? (
                    achievements.slice(0, 3).map((achievement) => {
                      const unlockedAt = unlockedAchievements.get(
                        achievement.id
                      );

                      return (
                        <article
                          className={`rounded-2xl bg-white/[0.03] p-3 ${
                            unlockedAt ? "" : "opacity-60"
                          }`}
                          key={achievement.id}
                        >
                          <div className="flex items-center gap-3">
                            <ChallengeIcon
                              className="h-11 w-11 shrink-0"
                              icon={getAchievementIconKey(achievement.icon, achievement.slug)}
                            />
                            <span>
                              <span className="block text-sm font-semibold">
                                {achievement.name || "Achievement"}
                              </span>
                              <span className="text-xs text-zinc-500">
                                {unlockedAt
                                  ? new Date(unlockedAt).toLocaleDateString()
                                  : "Progress toward next unlock"}
                              </span>
                            </span>
                          </div>
                        </article>
                      );
                    })
                  ) : (
                    <p className="text-sm text-zinc-500">
                      No achievements unlocked yet.
                    </p>
                  )}
                </div>
              </section>
            </aside>
          </div>
          </ContentContainer>

          <ContentContainer className="pb-28 lg:pb-6">
            {setupErrors.length ? (
              <section className="rounded-2xl border border-yellow-400/20 bg-yellow-400/10 p-5 text-sm text-yellow-100 lg:col-span-2">
                <p className="font-semibold">Supabase setup still needed</p>
                <p className="mt-2 text-yellow-100/80">
                  The dashboard is connected, but one or more tables/policies are
                  missing. Create the tables and RLS policies from the steps below.
                </p>
              </section>
            ) : null}
            {!setupErrors.length ? (
              <OnboardingModal initialOpen={shouldShowOnboarding} />
            ) : null}
          </ContentContainer>
        </div>
      </div>
    </main>
  );
}
