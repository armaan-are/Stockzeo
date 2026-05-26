"use client";

import type {
  ChallengeAccount,
  ChallengeDefinition,
  ChallengeHolding,
  ChallengeLeaderboardEntry,
  ChallengeTrade,
  FriendProfile,
  Friendship,
} from "@/lib/challenges/types";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";

type Snapshot = {
  account: ChallengeAccount | null;
  challenge: ChallengeDefinition | null;
  completed: boolean;
  friends: FriendProfile[];
  friendships: Friendship[];
  friendsLeaderboard: ChallengeLeaderboardEntry[];
  globalLeaderboard: ChallengeLeaderboardEntry[];
  holdings: ChallengeHolding[];
  pendingFriendRequests: Friendship[];
  progress: string | null;
  round: {
    ends_at: string;
    status: "active" | "settling" | "settled";
  } | null;
  trades: ChallengeTrade[];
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

function displayName(profile: FriendProfile) {
  const name = [profile["First Name"], profile["Last Name"]]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");

  return name || profile.email || "Trader";
}

export default function ChallengeDetail({
  initialSnapshot,
  slug,
}: {
  initialSnapshot: Snapshot;
  slug: string;
}) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [message, setMessage] = useState("");
  const [showJoinNotice, setShowJoinNotice] = useState(false);
  const [showLeaveWarning, setShowLeaveWarning] = useState(false);
  const [friendQuery, setFriendQuery] = useState("");
  const [friendResults, setFriendResults] = useState<FriendProfile[]>([]);
  const [isPending, startTransition] = useTransition();
  const challenge = snapshot.challenge;
  const account = snapshot.account;
  const startingCash = Number(account?.starting_cash ?? challenge?.starting_cash ?? 100);
  const cashBalance = Number(account?.cash_balance ?? startingCash);
  const totalValue = Number(account?.total_value ?? startingCash);
  const holdingsValue = snapshot.holdings.reduce(
    (total, holding) =>
      total + Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0),
    0
  );
  const gainLoss = totalValue - startingCash;
  const progressPercent = startingCash > 0
    ? Math.max(0, Math.min(100, (totalValue / (startingCash * 2)) * 100))
    : 0;
  const tradeHref = `/trade?challenge=${encodeURIComponent(slug)}`;

  useEffect(() => {
    let ignore = false;

    async function searchFriends() {
      if (friendQuery.trim().length < 2) {
        setFriendResults([]);
        return;
      }

      const response = await fetch(
        `/api/friends/search?q=${encodeURIComponent(friendQuery)}`
      );
      const data = (await response.json()) as { results?: FriendProfile[] };

      if (!ignore) {
        setFriendResults(response.ok ? data.results ?? [] : []);
      }
    }

    const timeout = window.setTimeout(searchFriends, 250);

    return () => {
      ignore = true;
      window.clearTimeout(timeout);
    };
  }, [friendQuery]);

  function joinChallenge() {
    startTransition(async () => {
      setMessage("");
      const response = await fetch(`/api/challenges/${slug}/join`, {
        method: "POST",
      });
      const data = (await response.json()) as {
        error?: string;
        snapshot?: Snapshot;
      };

      if (!response.ok || !data.snapshot) {
        setMessage(data.error ?? "Unable to join challenge.");
        return;
      }

      setSnapshot(data.snapshot);
      setMessage("");
      setShowJoinNotice(true);
    });
  }

  function leaveChallenge() {
    startTransition(async () => {
      setMessage("");
      const response = await fetch(`/api/challenges/${slug}/leave`, {
        method: "POST",
      });

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setMessage(data.error ?? "Unable to leave challenge.");
        return;
      }

      setSnapshot({
        ...snapshot,
        account: null,
        globalLeaderboard: snapshot.globalLeaderboard.filter(
          (entry) => !entry.isCurrentUser
        ),
        friendsLeaderboard: [],
        holdings: [],
        trades: [],
      });
      setShowJoinNotice(false);
      setMessage("Challenge account closed.");
    });
  }

  function requestFriend(targetUserId: string) {
    startTransition(async () => {
      const response = await fetch("/api/friends/request", {
        body: JSON.stringify({ targetUserId }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (response.ok) {
        setFriendQuery("");
        setFriendResults([]);
        setMessage("Friend request sent.");
      }
    });
  }

  function respondToFriend(friendshipId: number, status: "accepted" | "declined") {
    startTransition(async () => {
      const response = await fetch("/api/friends/respond", {
        body: JSON.stringify({ friendshipId, status }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (response.ok) {
        setSnapshot({
          ...snapshot,
          pendingFriendRequests: snapshot.pendingFriendRequests.filter(
            (request) => request.id !== friendshipId
          ),
        });
      }
    });
  }

  return (
    <div className="mt-8 grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section>
        <section className="border-b border-white/10 pb-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="mb-3 text-xs font-black uppercase tracking-[0.16em] text-[#8fc8dd]">
                {challenge?.kind === "competition"
                  ? `${challenge.scope === "campus" ? "Campus private" : "Global"} live competition`
                  : "Badge goal"}
              </p>
              <h2 className="max-w-3xl text-5xl font-semibold tracking-tight text-[#1D8B6B] sm:text-6xl">
                {challenge?.title}
              </h2>
              <p className="mt-4 max-w-2xl text-lg font-semibold leading-7 text-zinc-400">
                {challenge?.description}
              </p>
              {snapshot.completed ? (
                <p className="mt-4 w-fit rounded-full bg-emerald-300/10 px-4 py-2 text-sm font-black text-emerald-300">
                  Completed - badge unlocked
                </p>
              ) : snapshot.progress ? (
                <p className="mt-4 text-sm font-bold text-zinc-300">
                  Progress: {snapshot.progress}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-3">
              {!account ? (
                <button
                  className="rounded-full bg-emerald-300 px-5 py-3 text-sm font-black text-black transition hover:bg-emerald-200 disabled:opacity-50"
                  disabled={isPending}
                  onClick={joinChallenge}
                  type="button"
                >
                  Join challenge
                </button>
              ) : (
                <button
                  className="rounded-full bg-white/[0.08] px-5 py-3 text-sm font-black text-zinc-200 transition hover:bg-white/[0.12] disabled:opacity-50"
                  disabled={isPending}
                  onClick={() => setShowLeaveWarning(true)}
                  type="button"
                >
                  Leave challenge
                </button>
              )}
            </div>
          </div>

          {showJoinNotice ? (
            <div className="mt-5 flex max-w-xl flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.06] p-4">
              <p className="text-sm font-black text-zinc-100">
                Challenge Account opened
              </p>
              <Link
                className="rounded-full bg-emerald-300 px-6 py-3 text-sm font-black text-black transition hover:bg-emerald-200"
                href={tradeHref}
              >
                Get trading
              </Link>
            </div>
          ) : message ? (
            <p className="mt-5 max-w-xl rounded-xl border border-white/10 bg-black/20 p-3 text-sm font-bold text-zinc-200">
              {message}
            </p>
          ) : null}
        </section>

        <section className="py-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold">Challenge progress</h2>
              <p className="mt-2 text-sm font-semibold text-zinc-500">
                {challenge?.kind === "competition"
                  ? `Only realized sales count toward rank. ${
                      snapshot.round
                        ? `Round ends ${new Date(snapshot.round.ends_at).toLocaleString()}.`
                        : ""
                    }`
                  : "Your restricted bankroll, marked against this challenge only."}
              </p>
            </div>
            {account ? (
              <Link
                className="rounded-full bg-emerald-300 px-6 py-3 text-sm font-black text-black transition hover:bg-emerald-200"
                href={tradeHref}
              >
                Get trading
              </Link>
            ) : null}
          </div>
          <div className="mt-6 border-y border-white/10 py-6">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                  Current equity
                </p>
                <p className="mt-2 text-5xl font-semibold tracking-tight text-[#1D8B6B]">
                  {formatCurrency(totalValue)}
                </p>
              </div>
              <p
                className={`text-xl font-black ${
                  gainLoss >= 0 ? "text-emerald-300" : "text-red-300"
                }`}
              >
                {formatCurrency(gainLoss)}{" "}
                {formatPercent(startingCash > 0 ? (gainLoss / startingCash) * 100 : 0)}
              </p>
            </div>
            <div className="mt-6 h-3 bg-white/10">
              <div
                className="h-full bg-[#579EBF]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="mt-5 grid gap-6 sm:grid-cols-3">
              <Metric label="Cash" value={formatCurrency(cashBalance)} />
              <Metric label="Securities" value={formatCurrency(holdingsValue)} />
              <Metric label="Starting stack" value={formatCurrency(startingCash)} />
            </div>
          </div>
        </section>

        <section className="py-8">
          <h2 className="text-2xl font-bold">Restrictions</h2>
          <div className="mt-5 grid gap-6 md:grid-cols-3">
            <Restriction title="Separate cash" value={formatCurrency(startingCash)} />
            <Restriction title="Scoped trades" value="Challenge ledger only" />
            <Restriction title="Market orders" value="Live quote execution" />
          </div>
          {challenge?.allowed_symbols?.length ? (
            <p className="mt-5 text-sm font-semibold text-zinc-400">
              Allowed symbols: {challenge.allowed_symbols.join(", ")}
            </p>
          ) : null}
        </section>

        <section className="py-8">
          <h2 className="text-2xl font-bold">Challenge holdings</h2>
          <div className="mt-5 space-y-3">
            {snapshot.holdings.length ? (
              snapshot.holdings.map((holding) => {
                const value =
                  Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0);
                const symbol = holding.symbol?.toUpperCase() || "";

                return (
                  <Link
                    className="flex items-center justify-between gap-4 py-3 transition hover:bg-white/[0.03]"
                    href={`/trade/${holding.symbol}?challenge=${encodeURIComponent(slug)}`}
                    key={holding.id}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[9px] bg-white">
                        <span className="text-xs font-black text-black">
                          {(symbol || "?").slice(0, 2)}
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold">{symbol || "Unknown"}</span>
                        <span className="block truncate text-xs text-zinc-500">
                          {holding.company_name || "No company name"}
                        </span>
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block font-semibold">
                        {formatCurrency(value)}
                      </span>
                      <span
                        className={`block text-xs ${
                          Number(holding.daily_change_percent ?? 0) >= 0
                            ? "text-emerald-300"
                            : "text-red-300"
                        }`}
                      >
                        {formatPercent(Number(holding.daily_change_percent ?? 0))}
                      </span>
                    </span>
                  </Link>
                );
              })
            ) : (
              <p className="py-8 text-sm font-semibold text-zinc-500">
                Once you join, use the normal trade page in challenge mode to
                build positions here.
              </p>
            )}
          </div>
        </section>
      </section>

      <aside className="self-start divide-y divide-white/10 rounded-2xl bg-[#191D2D] p-5 [&>section]:py-6 [&>section:first-child]:pt-0 [&>section:last-child]:pb-0">
        <Leaderboard
          title={challenge?.scope === "campus" ? "Campus leaderboard" : "Global leaderboard"}
          entries={snapshot.globalLeaderboard}
        />
        <Leaderboard title="Friends leaderboard" entries={snapshot.friendsLeaderboard} />

        <section>
          <h2 className="text-lg font-bold">Friends</h2>
          <input
            className="mt-4 w-full border-b border-white/20 bg-transparent py-3 text-sm font-bold outline-none transition placeholder:text-zinc-600 focus:border-emerald-300"
            onChange={(event) => setFriendQuery(event.target.value)}
            placeholder="Search traders by name or email"
            value={friendQuery}
          />
          <div className="mt-4 space-y-3">
            {friendResults.map((profile) => (
              <button
                className="flex w-full items-center justify-between gap-3 rounded-xl p-3 text-left transition hover:bg-white/[0.08]"
                key={profile.auth_user_id}
                onClick={() =>
                  profile.auth_user_id ? requestFriend(profile.auth_user_id) : undefined
                }
                type="button"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-black">
                    {displayName(profile)}
                  </span>
                  <span className="block truncate text-xs font-semibold text-zinc-500">
                    {profile.email}
                  </span>
                </span>
                <span className="text-xs font-black text-emerald-300">Add</span>
              </button>
            ))}
            {snapshot.pendingFriendRequests.map((request) => (
              <div className="rounded-xl p-3" key={request.id}>
                <p className="text-sm font-black">Pending friend request</p>
                <div className="mt-3 flex gap-2">
                  <button
                    className="rounded-full bg-emerald-300 px-3 py-1.5 text-xs font-black text-black"
                    onClick={() => respondToFriend(request.id, "accepted")}
                    type="button"
                  >
                    Accept
                  </button>
                  <button
                    className="rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-black text-zinc-300"
                    onClick={() => respondToFriend(request.id, "declined")}
                    type="button"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-bold">Recent challenge trades</h2>
          <div className="mt-4 space-y-4">
            {snapshot.trades.length ? (
              snapshot.trades.slice(0, 6).map((trade) => (
                <div className="flex justify-between gap-4" key={trade.id}>
                  <span>
                    <span className="block text-sm font-black">
                      {trade.side === "sell" ? "Sold" : "Bought"} {trade.symbol}
                    </span>
                    <span className="text-xs font-semibold text-zinc-500">
                      {Number(trade.quantity ?? 0).toLocaleString()} shares
                    </span>
                  </span>
                  <span className="text-right text-sm font-black">
                    {formatCurrency(Number(trade.total_amount ?? 0))}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-sm font-semibold text-zinc-500">
                Trades stay scoped to this challenge.
              </p>
            )}
          </div>
        </section>
      </aside>

      {showLeaveWarning ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 px-5">
          <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111a2d] p-6 shadow-2xl">
            <h2 className="text-2xl font-black">Leave challenge?</h2>
            <p className="mt-3 text-sm font-semibold leading-6 text-zinc-400">
              Leaving removes your current challenge account, holdings, and
              scoped trade history. Any badge already earned stays unlocked.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                className="rounded-full bg-white/[0.08] px-5 py-3 text-sm font-black text-zinc-200 transition hover:bg-white/[0.12]"
                onClick={() => setShowLeaveWarning(false)}
                type="button"
              >
                Keep challenge
              </button>
              <button
                className="rounded-full bg-red-300 px-5 py-3 text-sm font-black text-black transition hover:bg-red-200 disabled:opacity-50"
                disabled={isPending}
                onClick={() => {
                  setShowLeaveWarning(false);
                  leaveChallenge();
                }}
                type="button"
              >
                Leave and reset
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function Metric({
  label,
  tone,
  value,
}: {
  label: string;
  tone?: "up" | "down";
  value: string;
}) {
  return (
    <div>
      <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
        {label}
      </p>
      <p
        className={`mt-2 text-2xl font-black ${
          tone === "up" ? "text-emerald-300" : tone === "down" ? "text-red-300" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function Restriction({ title, value }: { title: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
        {title}
      </p>
      <p className="mt-2 text-lg font-black">{value}</p>
    </div>
  );
}

function Leaderboard({
  entries,
  title,
}: {
  entries: ChallengeLeaderboardEntry[];
  title: string;
}) {
  return (
    <section>
      <h2 className="text-lg font-bold">{title}</h2>
      <div className="mt-4 space-y-4">
        {entries.length ? (
          entries.slice(0, 6).map((entry) => (
            <div className="flex items-center justify-between gap-4" key={entry.rank}>
              <span className="min-w-0">
                <span className="block truncate text-sm font-black">
                  #{entry.rank} {entry.displayName}
                </span>
                <span
                  className={`mt-1 block text-xs font-bold ${
                    entry.gainLoss >= 0 ? "text-emerald-300" : "text-red-300"
                  }`}
                >
                  {formatCurrency(entry.gainLoss)}{" "}
                  {formatPercent(entry.gainLossPercent)}
                </span>
              </span>
              <span className="shrink-0 text-sm font-black">
                {formatCurrency(entry.totalEquity)}
              </span>
            </div>
          ))
        ) : (
          <p className="text-sm font-semibold text-zinc-500">
            No entries yet.
          </p>
        )}
      </div>
    </section>
  );
}
