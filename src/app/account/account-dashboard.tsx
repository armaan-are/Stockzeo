"use client";

import type {
  AccountHolding,
  AccountPortfolio,
  AccountTrade,
} from "@/lib/trading/account";
import CashOutButton from "@/components/cash-out-button";
import {
  formatLinkedAuthProviders,
  type LinkedAuthProviders,
} from "@/lib/auth/linked-providers";
import PerformanceChart, {
  type PerformanceChartPoint,
  type PerformanceChartRange,
} from "@/components/performance-chart";
import Link from "next/link";
import { useMemo, useState } from "react";

type Profile = {
  auth_user_id: string | null;
  email: string | null;
  "First Name": string | null;
  "Last Name": string | null;
};

type Friendship = {
  addressee_id: string | null;
  id: number;
  requester_id: string | null;
  status: string | null;
};

type HistoryPoint = {
  cash_balance: number | null;
  net_contributions: number | null;
  recorded_on: string | null;
  total_value: number | null;
};

type AccountSnapshot = {
  holdings: AccountHolding[];
  portfolio: AccountPortfolio | null;
  trades: AccountTrade[];
};

type AccountRange = "1m" | "3m" | "1y" | "all";

const accountRanges: { label: string; value: AccountRange }[] = [
  { label: "1M", value: "1m" },
  { label: "3M", value: "3m" },
  { label: "1Y", value: "1y" },
  { label: "All", value: "all" },
];

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 2,
    style: "currency",
  }).format(value);
}

function formatPercent(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function displayName(profile?: Profile | null) {
  const fullName = [profile?.["First Name"], profile?.["Last Name"]]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");

  return fullName || profile?.email || "Trader";
}

function getHoldingValue(holding: AccountHolding) {
  return Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0);
}

function getRangeCutoff(range: AccountRange) {
  if (range === "all") {
    return null;
  }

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

  return date.getTime();
}

function getPerformancePoints(
  points: HistoryPoint[],
  currentValue: number,
  range: AccountRange
): PerformanceChartPoint[] {
  const cutoff = getRangeCutoff(range);
  const parsedPoints = [
    ...points
      .filter((point) => point.recorded_on)
      .map((point) => ({
        timestamp: new Date(`${point.recorded_on}T12:00:00`).getTime(),
        value:
          Number(point.cash_balance ?? 0) +
          Number(point.total_value ?? 0) -
          Number(point.net_contributions ?? 0),
      })),
    {
      timestamp: Date.now(),
      value: currentValue,
    },
  ]
    .filter((point) => !cutoff || point.timestamp >= cutoff)
    .sort((left, right) => left.timestamp - right.timestamp);

  return parsedPoints.length ? parsedPoints : [{ timestamp: Date.now(), value: currentValue }];
}

export default function AccountDashboard({
  account,
  friendships,
  history,
  linkedAuthProviders,
  profile,
  userId,
}: {
  account: AccountSnapshot;
  friendships: Friendship[];
  history: HistoryPoint[];
  linkedAuthProviders: LinkedAuthProviders;
  profile: Profile | null;
  userId: string;
}) {
  const [currentAccount] = useState(account);
  const [accountRange, setAccountRange] = useState<AccountRange>("1m");
  const [tradePage, setTradePage] = useState(0);
  const cashBalance = Number(currentAccount.portfolio?.cash_balance ?? 0);
  const securitiesValue = currentAccount.holdings.reduce(
    (total, holding) => total + getHoldingValue(holding),
    0
  );
  const totalAccount = cashBalance + securitiesValue;
  const startingBalance = Number(
    currentAccount.portfolio?.starting_balance ?? totalAccount
  );
  const netContributions = Number(currentAccount.portfolio?.net_contributions ?? 0);
  const contributionAdjustedAccount = totalAccount - netContributions;
  const allTimeGain = contributionAdjustedAccount - startingBalance;
  const returnCapital = startingBalance + netContributions;
  const allTimePercent =
    returnCapital > 0 ? (allTimeGain / returnCapital) * 100 : 0;
  const sortedHoldings = [...currentAccount.holdings].sort(
    (left, right) => getHoldingValue(right) - getHoldingValue(left)
  );
  const performancePoints = useMemo(
    () => getPerformancePoints(history, contributionAdjustedAccount, accountRange),
    [accountRange, contributionAdjustedAccount, history]
  );
  const tradesPerPage = 25;
  const tradePageCount = Math.max(1, Math.ceil(currentAccount.trades.length / tradesPerPage));
  const visibleTrades = currentAccount.trades.slice(
    tradePage * tradesPerPage,
    (tradePage + 1) * tradesPerPage
  );

  return (
    <div className="mt-8 grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section>
        <section className="border-b border-white/10 pb-8">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-500">
            Account overview
          </p>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-5">
            <div>
              <h2 className="text-5xl font-semibold tracking-tight text-[#22c55e] sm:text-6xl">
                {formatCurrency(totalAccount)}
              </h2>
              <p className="mt-3 text-lg font-semibold text-zinc-400">
                {displayName(profile)} · {profile?.email}
              </p>
            </div>
            <p
              className={`text-xl font-black ${
                allTimeGain >= 0 ? "text-[#22c55e]" : "text-red-300"
              }`}
            >
              {formatCurrency(allTimeGain)} {formatPercent(allTimePercent)}
            </p>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-4">
            <Metric label="Cash" value={formatCurrency(cashBalance)} />
            <Metric label="Securities" value={formatCurrency(securitiesValue)} />
            <Metric
              label="Realized"
              value={formatCurrency(
                Number(currentAccount.portfolio?.realized_gain_loss ?? 0)
              )}
            />
            <Metric
              label="Unrealized"
              value={formatCurrency(
                Number(currentAccount.portfolio?.unrealized_gain_loss ?? 0)
              )}
            />
          </div>
          {netContributions > 0 ? (
            <p className="mt-5 text-sm font-semibold text-zinc-500">
              Performance excludes {formatCurrency(netContributions)} of virtual cash added after setup, so adding practice money does not count as a gain.
            </p>
          ) : null}
        </section>

        <section className="py-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">Account performance</h2>
              <p className="mt-2 text-sm font-semibold text-zinc-500">
                Contribution-adjusted account history with the latest marked value included.
              </p>
            </div>
            <div className="flex max-w-full gap-2 overflow-x-auto pb-1 text-xs font-black">
              {accountRanges.map((range) => (
                <button
                  className={`flex min-h-10 min-w-12 shrink-0 items-center justify-center rounded-[10px] border px-3 py-2 transition ${
                    accountRange === range.value
                      ? "border-[#22c55e]/40 bg-[#22c55e]/15 text-[#22c55e]"
                      : "border-white/[0.07] text-[#7F8A9F] hover:border-white/15 hover:text-white"
                  }`}
                  key={range.value}
                  onClick={() => setAccountRange(range.value)}
                  type="button"
                >
                  {range.label}
                </button>
              ))}
            </div>
          </div>

          <PerformanceChart
            ariaLabel="Account performance chart"
            className="mt-6 h-72 overflow-hidden border-y border-white/10 bg-black/10"
            fillColor="#22c55e"
            gradientId="accountPerformanceFill"
            lineColor="#22c55e"
            nativeMobileStyle
            points={performancePoints}
            range={accountRange as PerformanceChartRange}
          />
        </section>

        <section className="py-8">
          <h2 className="text-2xl font-bold">Detailed holdings</h2>
          <div className="mt-5 divide-y divide-white/10">
            {sortedHoldings.length ? (
              sortedHoldings.map((holding) => {
                const symbol = holding.symbol?.toUpperCase() || "";
                const value = getHoldingValue(holding);
                const allocation = securitiesValue > 0 ? (value / securitiesValue) * 100 : 0;
                const gain =
                  (Number(holding.current_price ?? 0) -
                    Number(holding.average_cost ?? 0)) *
                  Number(holding.quantity ?? 0);

                return (
                  <div
                    className="grid gap-4 py-5 transition hover:bg-white/[0.03] md:grid-cols-[minmax(0,1.3fr)_120px_130px_130px_110px]"
                    key={holding.id}
                  >
                    <Link
                      className="flex min-w-0 items-center gap-3"
                      href={symbol ? `/trade/${symbol}` : "/trade"}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[9px] bg-white text-xs font-black text-black">
                        {(symbol || "?").slice(0, 2)}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-lg font-black">
                          {symbol || "Unknown"}
                        </span>
                        <span className="block truncate text-xs font-semibold text-zinc-500">
                          {holding.company_name || "No company name"}
                        </span>
                      </span>
                    </Link>
                    <span>
                      <span className="block text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                        Shares
                      </span>
                      <span className="mt-1 block font-black">
                        {Number(holding.quantity ?? 0).toLocaleString()}
                      </span>
                    </span>
                    <span>
                      <span className="block text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                        Value
                      </span>
                      <span className="mt-1 block font-black">
                        {formatCurrency(value)}
                      </span>
                    </span>
                    <span>
                      <span className="block text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                        Gain
                      </span>
                      <span
                        className={`mt-1 block font-black ${
                          gain >= 0 ? "text-[#22c55e]" : "text-red-300"
                        }`}
                      >
                        {formatCurrency(gain)}
                      </span>
                    </span>
                    <span className="flex items-start justify-end">
                      {symbol ? (
                        <CashOutButton
                          currentPrice={Number(holding.current_price ?? 0)}
                          maxShares={Number(holding.quantity ?? 0)}
                          onComplete={() => window.location.reload()}
                          symbol={symbol}
                        />
                      ) : null}
                    </span>
                    <span className="md:col-span-4">
                      <span className="block h-2 bg-white/10">
                        <span
                          className="block h-full bg-[#579EBF]"
                          style={{ width: `${Math.min(100, allocation)}%` }}
                        />
                      </span>
                    </span>
                  </div>
                );
              })
            ) : (
              <p className="py-8 text-sm font-semibold text-zinc-500">
                Bought stocks will appear here.
              </p>
            )}
          </div>
        </section>

        <section className="py-8" id="transaction-history">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">Transaction history</h2>
              <p className="mt-2 text-sm font-semibold text-zinc-500">
                {currentAccount.trades.length.toLocaleString()} simulated orders, newest first.
              </p>
            </div>
            {tradePageCount > 1 ? (
              <p className="text-xs font-black text-zinc-500">
                Page {tradePage + 1} of {tradePageCount}
              </p>
            ) : null}
          </div>
          <div className="mt-5 divide-y divide-white/10">
            {currentAccount.trades.length ? (
              visibleTrades.map((trade) => (
                <div
                  className="grid gap-3 py-4 sm:grid-cols-[1fr_100px_120px_130px]"
                  key={trade.id}
                >
                  <p className="font-black">
                    {trade.side === "sell" ? "Sold" : "Bought"} {trade.symbol}
                  </p>
                  <p className="font-bold text-zinc-400">
                    {Number(trade.quantity ?? 0).toLocaleString()} sh
                  </p>
                  <p className="font-bold text-zinc-400">
                    {formatCurrency(Number(trade.price ?? 0))}
                  </p>
                  <p
                    className={`font-black ${
                      trade.side === "sell" ? "text-[#22c55e]" : "text-zinc-100"
                    }`}
                  >
                    {trade.side === "sell" ? "+" : "-"}
                    {formatCurrency(Number(trade.total_amount ?? 0))}
                  </p>
                  <p className="text-xs font-semibold text-zinc-500 sm:col-span-4">
                    {trade.created_at
                      ? new Date(trade.created_at).toLocaleString()
                      : "Execution time unavailable"}
                    {trade.id ? ` · Receipt #${trade.id}` : ""}
                  </p>
                </div>
              ))
            ) : (
              <p className="py-8 text-sm font-semibold text-zinc-500">
                Trades will appear here.
              </p>
            )}
          </div>
          {tradePageCount > 1 ? (
            <div className="mt-5 flex justify-end gap-3">
              <button className="rounded-xl border border-white/10 px-4 py-2 text-sm font-black disabled:opacity-40" disabled={tradePage === 0} onClick={() => setTradePage((page) => Math.max(0, page - 1))} type="button">
                Previous
              </button>
              <button className="rounded-xl border border-white/10 px-4 py-2 text-sm font-black disabled:opacity-40" disabled={tradePage >= tradePageCount - 1} onClick={() => setTradePage((page) => Math.min(tradePageCount - 1, page + 1))} type="button">
                Next
              </button>
            </div>
          ) : null}
        </section>
      </section>

      <aside className="self-start rounded-2xl bg-[#191D2D] p-5">
        <section>
          <h2 className="text-lg font-bold">Account notes</h2>
          <div className="mt-4 space-y-3 text-sm font-bold">
            <Row label="User id" value={userId.slice(0, 8)} />
            <Row
              label="Sign-in"
              value={formatLinkedAuthProviders(linkedAuthProviders)}
            />
            <Row
              label="Google"
              value={linkedAuthProviders.google ? "Connected" : "Not connected"}
            />
            <Row
              label="Apple"
              value={linkedAuthProviders.apple ? "Connected" : "Not connected"}
            />
            <Row label="Connections" value={friendships.length.toLocaleString()} />
            <Row
              label="Holdings"
              value={currentAccount.holdings.length.toLocaleString()}
            />
            <Row
              label="Trades"
              value={currentAccount.trades.length.toLocaleString()}
            />
            <Row label="Virtual cash added" value={formatCurrency(netContributions)} />
          </div>
        </section>
      </aside>

    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-black">{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-zinc-500">{label}</span>
      <span className="text-right text-zinc-100">{value}</span>
    </div>
  );
}
