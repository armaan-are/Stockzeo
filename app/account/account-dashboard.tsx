"use client";

import type {
  AccountHolding,
  AccountPortfolio,
  AccountTrade,
} from "@/lib/trading/account";
import CashOutButton from "@/components/cash-out-button";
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
  recorded_on: string | null;
  total_value: number | null;
};

type AccountSnapshot = {
  holdings: AccountHolding[];
  portfolio: AccountPortfolio | null;
  trades: AccountTrade[];
};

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

function getChartModel(points: HistoryPoint[], currentValue: number) {
  const parsedPoints = [
    ...points
      .filter((point) => point.recorded_on)
      .map((point) => ({
        label: new Date(`${point.recorded_on}T12:00:00`).toLocaleDateString(
          "en-US",
          { day: "numeric", month: "short" }
        ),
        timestamp: new Date(`${point.recorded_on}T12:00:00`).getTime(),
        value: Number(point.total_value ?? 0) + Number(point.cash_balance ?? 0),
      })),
    {
      label: "Now",
      timestamp: Date.now(),
      value: currentValue,
    },
  ].sort((left, right) => left.timestamp - right.timestamp);

  const width = 720;
  const height = 260;
  const left = 66;
  const right = 18;
  const top = 20;
  const bottom = 38;
  const values = parsedPoints.map((point) => point.value);
  const rawMin = Math.min(...values, currentValue);
  const rawMax = Math.max(...values, currentValue);
  const padding =
    rawMax === rawMin ? Math.max(Math.abs(rawMax) * 0.02, 100) : (rawMax - rawMin) * 0.1;
  const min = rawMin - padding;
  const max = rawMax + padding;
  const spread = Math.max(max - min, 1);
  const usableWidth = width - left - right;
  const usableHeight = height - top - bottom;
  const coordinates = parsedPoints.map((point, index) => {
    const x =
      parsedPoints.length === 1
        ? left + usableWidth / 2
        : left + (index / (parsedPoints.length - 1)) * usableWidth;
    const y = top + (1 - (point.value - min) / spread) * usableHeight;

    return { ...point, x, y };
  });
  const path = coordinates
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`
    )
    .join(" ");
  const yTicks = [max, min + spread / 2, min].map((value) => ({
    label: formatCurrency(value),
    y: top + (1 - (value - min) / spread) * usableHeight,
  }));
  const xIndexes = Array.from(
    new Set([0, Math.floor((coordinates.length - 1) / 2), coordinates.length - 1])
  );

  return {
    coordinates,
    path,
    xTicks: xIndexes.map((index) => ({
      label: coordinates[index]?.label ?? "",
      x: coordinates[index]?.x ?? left,
    })),
    yTicks,
  };
}

export default function AccountDashboard({
  account,
  friendships,
  history,
  profile,
  userId,
}: {
  account: AccountSnapshot;
  friendships: Friendship[];
  history: HistoryPoint[];
  profile: Profile | null;
  userId: string;
}) {
  const [currentAccount] = useState(account);
  const cashBalance = Number(currentAccount.portfolio?.cash_balance ?? 0);
  const securitiesValue = currentAccount.holdings.reduce(
    (total, holding) => total + getHoldingValue(holding),
    0
  );
  const totalAccount = cashBalance + securitiesValue;
  const startingBalance = Number(
    currentAccount.portfolio?.starting_balance ?? totalAccount
  );
  const allTimeGain = totalAccount - startingBalance;
  const allTimePercent =
    startingBalance > 0 ? (allTimeGain / startingBalance) * 100 : 0;
  const sortedHoldings = [...currentAccount.holdings].sort(
    (left, right) => getHoldingValue(right) - getHoldingValue(left)
  );
  const chart = useMemo(
    () => getChartModel(history, totalAccount),
    [history, totalAccount]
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
              <h2 className="text-5xl font-semibold tracking-tight text-[#1D8B6B] sm:text-6xl">
                {formatCurrency(totalAccount)}
              </h2>
              <p className="mt-3 text-lg font-semibold text-zinc-400">
                {displayName(profile)} · {profile?.email}
              </p>
            </div>
            <p
              className={`text-xl font-black ${
                allTimeGain >= 0 ? "text-emerald-300" : "text-red-300"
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
        </section>

        <section className="py-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">Account performance</h2>
              <p className="mt-2 text-sm font-semibold text-zinc-500">
                Portfolio history with the latest marked account value included.
              </p>
            </div>
            <div className="flex rounded-full bg-black/20 p-1 text-xs font-black">
              {["1M", "3M", "1Y", "All"].map((range) => (
                <button
                  className="rounded-full px-3 py-1.5 text-zinc-400 transition first:bg-[#579EBF] first:text-black hover:text-white"
                  key={range}
                  type="button"
                >
                  {range}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 h-72 overflow-hidden border-y border-white/10 bg-black/10">
            <svg
              aria-label="Account performance chart"
              className="h-full w-full"
              preserveAspectRatio="none"
              role="img"
              viewBox="0 0 720 260"
            >
              {chart.yTicks.map((tick) => (
                <line
                  key={tick.label}
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="1"
                  x1="66"
                  x2="702"
                  y1={tick.y}
                  y2={tick.y}
                />
              ))}
              {chart.yTicks.map((tick) => (
                <text
                  fill="rgba(255,255,255,0.5)"
                  fontSize="11"
                  fontWeight="700"
                  key={tick.label}
                  textAnchor="end"
                  x="58"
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
                  y="246"
                >
                  {tick.label}
                </text>
              ))}
              <path
                d={chart.path}
                fill="none"
                stroke="#579EBF"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="4"
              />
              {chart.coordinates.map((point) => (
                <circle
                  cx={point.x}
                  cy={point.y}
                  fill="#0B1426"
                  key={`${point.timestamp}-${point.value}`}
                  r="4"
                  stroke="#579EBF"
                  strokeWidth="2"
                />
              ))}
            </svg>
          </div>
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
                          gain >= 0 ? "text-emerald-300" : "text-red-300"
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

        <section className="py-8">
          <h2 className="text-2xl font-bold">Transaction history</h2>
          <div className="mt-5 divide-y divide-white/10">
            {currentAccount.trades.length ? (
              currentAccount.trades.map((trade) => (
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
                      trade.side === "sell" ? "text-emerald-300" : "text-zinc-100"
                    }`}
                  >
                    {trade.side === "sell" ? "+" : "-"}
                    {formatCurrency(Number(trade.total_amount ?? 0))}
                  </p>
                </div>
              ))
            ) : (
              <p className="py-8 text-sm font-semibold text-zinc-500">
                Trades will appear here.
              </p>
            )}
          </div>
        </section>
      </section>

      <aside className="space-y-6">
        <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
          <h2 className="text-lg font-bold">Account notes</h2>
          <div className="mt-4 space-y-3 text-sm font-bold">
            <Row label="User id" value={userId.slice(0, 8)} />
            <Row label="Connections" value={friendships.length.toLocaleString()} />
            <Row
              label="Holdings"
              value={currentAccount.holdings.length.toLocaleString()}
            />
            <Row
              label="Trades"
              value={currentAccount.trades.length.toLocaleString()}
            />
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
