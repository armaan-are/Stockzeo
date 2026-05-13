import { logout } from "@/app/auth/actions";
import AddCashButton from "@/components/add-cash-button";
import AppSidebar from "@/components/app-sidebar";
import CashOutButton from "@/components/cash-out-button";
import DashboardMoversCard from "@/components/dashboard-movers-card";
import StockSearchBar from "@/components/stock-search-bar";
import { getCompanyProfile } from "@/lib/market/finnhub";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { refreshPortfolioMarketSnapshot } from "@/lib/trading/portfolio-refresh";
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

type ChartPoint = {
  timestamp: number;
  total_value: number;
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

type WatchlistItem = {
  id: number;
  symbol: string | null;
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

function getChartModel(points: ChartPoint[]) {
  if (!points.length) {
    return {
      fillPath: "",
      linePath: "",
      points: [] as { x: number; y: number }[],
      xTicks: [] as { label: string; x: number }[],
      yTicks: [] as { label: string; y: number }[],
    };
  }

  const width = 720;
  const height = 240;
  const left = 72;
  const right = 18;
  const top = 20;
  const bottom = 36;
  const values = points.map((point) => Number(point.total_value ?? 0));
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const domainPadding =
    rawMax === rawMin
      ? Math.max(Math.abs(rawMax) * 0.01, 100)
      : (rawMax - rawMin) * 0.08;
  const min = rawMin - domainPadding;
  const max = rawMax + domainPadding;
  const spread = Math.max(max - min, 1);
  const usableWidth = width - left - right;
  const usableHeight = height - top - bottom;
  const markerCoordinates = points.map((point, index) => {
    const value = Number(point.total_value ?? 0);
    const x =
      points.length === 1
        ? left + usableWidth / 2
        : left + (index / (points.length - 1)) * usableWidth;
    const y = top + (1 - (value - min) / spread) * usableHeight;

    return { x, y };
  });
  const lineCoordinates =
    markerCoordinates.length === 1
      ? [
          { x: left, y: markerCoordinates[0].y },
          { x: width - right, y: markerCoordinates[0].y },
        ]
      : markerCoordinates;
  const linePath = lineCoordinates
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`
    )
    .join(" ");
  const xIndexes = Array.from(
    new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])
  );
  const yValues = [max, min + spread / 2, min];

  return {
    fillPath: linePath
      ? `${linePath} L ${lineCoordinates.at(-1)?.x.toFixed(2)} ${height - bottom} L ${lineCoordinates[0].x.toFixed(2)} ${height - bottom} Z`
      : "",
    linePath,
    points: markerCoordinates,
    xTicks: xIndexes.map((index) => ({
      label: formatChartTick(points[index].timestamp, points),
      x: markerCoordinates[index].x,
    })),
    yTicks: yValues.map((value) => ({
      label: formatCurrency(value),
      y: top + (1 - (value - min) / spread) * usableHeight,
    })),
  };
}

function formatChartTick(timestamp: number, points: ChartPoint[]) {
  const sameDay = points.every(
    (point) =>
      new Date(point.timestamp).toDateString() === new Date(timestamp).toDateString()
  );

  return new Date(timestamp).toLocaleDateString("en-US", {
    day: "numeric",
    hour: sameDay ? "numeric" : undefined,
    minute: sameDay ? "2-digit" : undefined,
    month: "short",
  });
}

function buildChartPoints({
  currentPortfolioBalance,
  historyStartDate,
  portfolioHistory,
  trades,
}: {
  currentPortfolioBalance: number;
  historyStartDate: string | null;
  portfolioHistory: PortfolioHistoryPoint[];
  trades: Trade[];
}) {
  const events: ChartPoint[] = [];

  portfolioHistory.forEach((point) => {
    if (!point.recorded_on) {
      return;
    }

    events.push({
      timestamp: new Date(`${point.recorded_on}T23:59:00`).getTime(),
      total_value: Number(point.total_value ?? 0),
    });
  });

  let runningPortfolioValue = 0;
  const sortedTrades = [...trades].sort((left, right) =>
    (left.created_at ?? "").localeCompare(right.created_at ?? "")
  );

  sortedTrades.forEach((trade) => {
    if (!trade.created_at) {
      return;
    }

    const amount = Number(trade.total_amount ?? 0);

    if (trade.side === "buy") {
      runningPortfolioValue += amount;
    } else if (trade.side === "sell") {
      runningPortfolioValue = Math.max(0, runningPortfolioValue - amount);
    }

    events.push({
      timestamp: new Date(trade.created_at).getTime(),
      total_value: toDashboardMoney(runningPortfolioValue),
    });
  });

  events.sort((left, right) => left.timestamp - right.timestamp);

  const filteredPoints = historyStartDate
    ? events.filter(
        (point) => point.timestamp >= new Date(`${historyStartDate}T00:00:00`).getTime()
      )
    : events;

  const anchorPoint =
    historyStartDate && events.length
      ? [...events]
          .reverse()
          .find(
            (point) =>
              point.timestamp < new Date(`${historyStartDate}T00:00:00`).getTime()
          )
      : null;

  const points = [
    ...(anchorPoint ? [anchorPoint] : []),
    ...filteredPoints,
  ];

  const nowPoint = {
    timestamp: Date.now(),
    total_value: currentPortfolioBalance,
  };

  const chartPoints = points.length ? points : [nowPoint];
  const lastPoint = chartPoints.at(-1);

  if (!lastPoint || lastPoint.total_value !== currentPortfolioBalance) {
    chartPoints.push(nowPoint);
  }

  return chartPoints;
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
    chartTradesResult,
    watchlistItemsResult,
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
    historyStartDate
      ? supabase
          .from("trades")
          .select("id,symbol,side,quantity,price,total_amount,created_at")
          .eq("user_id", user.id)
          .gte("created_at", `${historyStartDate}T00:00:00`)
          .order("created_at", { ascending: true })
      : supabase
          .from("trades")
          .select("id,symbol,side,quantity,price,total_amount,created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: true }),
    supabase
      .from("watchlist_items")
      .select("id,symbol")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(6),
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
  let portfolio = portfolioResult.data as Portfolio | null;
  const portfolioHistory = (portfolioHistoryResult.data ??
    []) as PortfolioHistoryPoint[];
  let holdings = (holdingsListResult.data ?? []) as Holding[];
  const trades = (tradesResult.data ?? []) as Trade[];
  const chartTrades = (chartTradesResult.data ?? []) as Trade[];
  const achievements = (achievementsResult.data ??
    []) as AchievementDefinition[];
  const userAchievements = (userAchievementsResult.data ??
    []) as UserAchievement[];
  const watchlistItems = (watchlistItemsResult.data ?? []) as WatchlistItem[];
  const hasSetupErrors = [
    profileResult.error,
    portfolioResult.error,
    portfolioHistoryResult.error,
    holdingsListResult.error,
    tradesResult.error,
    chartTradesResult.error,
    watchlistItemsResult.error,
    achievementsResult.error,
    userAchievementsResult.error,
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
  const chartPoints = buildChartPoints({
    currentPortfolioBalance: portfolioBalance,
    historyStartDate,
    portfolioHistory,
    trades: chartTrades,
  });
  const chart = getChartModel(chartPoints);
  const firstName = profile?.["First Name"]?.trim();
  const greeting = getGreeting();
  const setupErrors = [
    profileResult.error?.message,
    portfolioResult.error?.message,
    portfolioHistoryResult.error?.message,
    holdingsListResult.error?.message,
    tradesResult.error?.message,
    chartTradesResult.error?.message,
    watchlistItemsResult.error?.message,
    achievementsResult.error?.message,
    userAchievementsResult.error?.message,
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-[#0B1426] text-white font-bold">
      <div className="grid min-h-screen lg:h-screen lg:grid-cols-[240px_1fr] lg:overflow-hidden">
        <AppSidebar current="dashboard" />

        <div className="px-5 py-6 sm:px-8 lg:overflow-y-auto lg:px-10">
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

          <div className="mt-6">
            <StockSearchBar />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)]">
            <section>
              <section className="py-8">
                <h2 className="text-2xl font-bold">Securities Balance</h2>
                <div className="mt-1 flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="mt-2 text-5xl font-semibold tracking-tight text-[#1D8B6B] sm:text-6xl">
                      {formatCurrency(portfolioBalance)}
                    </p>
                  </div>
                  <div
                    className={`rounded-full px-4 py-2 text-sm font-bold ${
                      dailyChangeAmount >= 0
                        ? "bg-emerald-400/10 text-emerald-300"
                        : "bg-red-400/10 text-red-300"
                    }`}
                  >
                    {dailyChangeAmount >= 0 ? "+" : ""}
                    {formatCurrency(dailyChangeAmount)}{" "}
                    {formatPercent(dailyChangePercent)}
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                      Cash balance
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
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-bold">My Performance</h2>
                  </div>
                  <div className="flex rounded-full bg-black/20 p-1">
                    {historyRanges.map((range) => (
                      <a
                        className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                          selectedRange === range.value
                            ? "bg-[#579EBF] text-black"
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

                <div className="mt-5 h-56 overflow-hidden">
                  <svg
                    aria-label="Portfolio balance chart"
                    className="h-full w-full"
                    preserveAspectRatio="none"
                    role="img"
                    viewBox="0 0 720 240"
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
                          stopColor="#579EBF"
                          stopOpacity="0.28"
                        />
                        <stop
                          offset="100%"
                          stopColor="#579EBF"
                          stopOpacity="0"
                        />
                      </linearGradient>
                    </defs>
                    {chart.yTicks.map((tick) => (
                      <line
                        key={tick.label}
                        stroke="rgba(255,255,255,0.08)"
                        strokeWidth="1"
                        x1="72"
                        x2="702"
                        y1={tick.y}
                        y2={tick.y}
                      />
                    ))}
                    <line
                      stroke="rgba(255,255,255,0.12)"
                      strokeWidth="1"
                      x1="72"
                      x2="702"
                      y1="204"
                      y2="204"
                    />
                    {chart.yTicks.map((tick) => (
                      <text
                        fill="rgba(255,255,255,0.48)"
                        fontSize="11"
                        fontWeight="700"
                        key={tick.label}
                        textAnchor="end"
                        x="62"
                        y={tick.y + 4}
                      >
                        {tick.label}
                      </text>
                    ))}
                    {chart.xTicks.map((tick) => (
                      <text
                        fill="rgba(255,255,255,0.42)"
                        fontSize="11"
                        fontWeight="700"
                        key={`${tick.label}-${tick.x}`}
                        textAnchor="middle"
                        x={tick.x}
                        y="228"
                      >
                        {tick.label}
                      </text>
                    ))}
                    {chart.fillPath ? (
                      <path d={chart.fillPath} fill="url(#portfolioChartFill)" />
                    ) : null}
                    {chart.linePath ? (
                      <path
                        d={chart.linePath}
                        fill="none"
                        stroke="#579EBF"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="4"
                      />
                    ) : null}
                    {chart.points.map((point) => (
                      <circle
                        cx={point.x}
                        cy={point.y}
                        fill="#0B1426"
                        key={`${point.x}-${point.y}`}
                        r="4"
                        stroke="#579EBF"
                        strokeWidth="2"
                      />
                    ))}
                  </svg>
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
                    <span className="text-2xl font-black text-sky-300">
                      &lt;&gt;
                    </span>
                    <span className="block text-xl font-black leading-none text-white">
                      Trade
                    </span>
                  </Link>
                  {[
                    { color: "text-emerald-300", icon: "$", label: "Withdraw" },
                    { color: "text-red-300", icon: "H", label: "History" },
                  ].map((action) => (
                    <button
                      className="flex aspect-square flex-col items-start justify-between rounded-[15px] bg-[#181d2d] p-5 text-left transition duration-200 hover:bg-[#1f2638]"
                      key={action.label}
                      type="button"
                    >
                      <span className={`text-2xl font-black ${action.color}`}>
                        {action.icon}
                      </span>
                      <span className="block text-xl font-black leading-none text-white">
                        {action.label}
                      </span>
                    </button>
                  ))}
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
                                    ? "text-emerald-300"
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
                                    ? "text-emerald-300"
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

            <aside className="space-y-6">
              <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
                <h2 className="text-lg font-semibold">Biggest holding</h2>
                {biggestHolding ? (
                  <Link
                    className="mt-4 flex items-center justify-between gap-4 rounded-xl bg-white/[0.04] p-4 transition hover:bg-white/[0.08]"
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
                  <p className="mt-4 rounded-xl bg-white/[0.04] p-4 text-sm text-zinc-500">
                    No holdings yet.
                  </p>
                )}
              </section>

              <DashboardMoversCard />

              <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
                <h2 className="text-lg font-semibold">Watchlist</h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  {watchlistItems.length ? (
                    watchlistItems.map((item) => (
                      <Link
                        className="rounded-full bg-white/[0.06] px-3 py-2 text-sm font-black transition hover:bg-white/[0.1]"
                        href={item.symbol ? `/trade/${item.symbol}` : "/trade"}
                        key={item.id}
                      >
                        {item.symbol || "Unknown"}
                      </Link>
                    ))
                  ) : (
                    <p className="text-sm font-semibold text-zinc-500">
                      Saved symbols will appear here.
                    </p>
                  )}
                </div>
              </section>

              <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
                <h2 className="text-lg font-semibold">Achievements</h2>
                <div className="mt-4 space-y-3">
                  {achievements.length ? (
                    achievements.slice(0, 3).map((achievement) => {
                      const unlockedAt = unlockedAchievements.get(
                        achievement.id
                      );

                      return (
                        <article
                          className={`rounded-xl bg-white/[0.04] p-3 ${
                            unlockedAt ? "" : "opacity-60"
                          }`}
                          key={achievement.id}
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-xl">
                              {achievement.icon || "*"}
                            </span>
                            <span>
                              <span className="block text-sm font-semibold">
                                {achievement.name || "Achievement"}
                              </span>
                              <span className="text-xs text-zinc-500">
                                {unlockedAt
                                  ? new Date(unlockedAt).toLocaleDateString()
                                  : achievement.description || "Locked"}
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
