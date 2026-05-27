"use client";

import { ChallengeIcon } from "@/components/challenge-icon";
import type {
  ChallengeAccount,
  ChallengeDefinition,
  ChallengeHolding,
  ChallengeLeaderboardEntry,
  ChallengeProgressEvent,
  ChallengeTrade,
  FriendProfile,
  Friendship,
} from "@/lib/challenges/types";
import Link from "next/link";
import { useEffect, useState, useTransition, type ReactNode } from "react";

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
  progressEvents: ChallengeProgressEvent[];
  progress: string | null;
  round: { ends_at: string; status: "active" | "settling" | "settled" } | null;
  trades: ChallengeTrade[];
};

function money(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 2,
    style: "currency",
  }).format(value);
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
  const [showLeaveWarning, setShowLeaveWarning] = useState(false);
  const [friendQuery, setFriendQuery] = useState("");
  const [friendResults, setFriendResults] = useState<FriendProfile[]>([]);
  const [isPending, startTransition] = useTransition();
  const challenge = snapshot.challenge;
  const account = snapshot.account;
  const startingCash = Number(account?.starting_cash ?? challenge?.starting_cash ?? 100);
  const cash = Number(account?.cash_balance ?? startingCash);
  const equity = Number(account?.total_value ?? startingCash);
  const unrealized = Number(account?.unrealized_gain_loss ?? 0);
  const realized = Number(account?.realized_gain_loss ?? 0);
  const holdingsValue = snapshot.holdings.reduce(
    (total, holding) => total + Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0),
    0
  );
  const target = Number(
    challenge?.objective_amount ??
      (challenge?.rules?.minProfit as number | undefined) ??
      0
  );
  const remaining = Math.max(0, target - realized);
  const progressPercent = target > 0 ? Math.min(100, Math.max(0, (realized / target) * 100)) : 0;
  const ownRank = snapshot.globalLeaderboard.find((entry) => entry.isCurrentUser)?.rank;
  const bestFriend = snapshot.friendsLeaderboard.find((entry) => !entry.isCurrentUser);
  const tradeHref = `/trade?challenge=${encodeURIComponent(slug)}`;

  useEffect(() => {
    let ignore = false;
    async function searchFriends() {
      if (friendQuery.trim().length < 2) {
        setFriendResults([]);
        return;
      }
      const response = await fetch(`/api/friends/search?q=${encodeURIComponent(friendQuery)}`);
      const data = (await response.json()) as { results?: FriendProfile[] };
      if (!ignore) setFriendResults(response.ok ? data.results ?? [] : []);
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
      const response = await fetch(`/api/challenges/${slug}/join`, { method: "POST" });
      const data = (await response.json()) as { error?: string; snapshot?: Snapshot };
      if (!response.ok || !data.snapshot) {
        setMessage(data.error ?? "Unable to join challenge.");
        return;
      }
      setSnapshot(data.snapshot);
      setMessage("Challenge account opened. Your separate bankroll is ready.");
    });
  }

  function leaveChallenge() {
    startTransition(async () => {
      const response = await fetch(`/api/challenges/${slug}/leave`, { method: "POST" });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setMessage(data.error ?? "Unable to leave challenge.");
        return;
      }
      setSnapshot({
        ...snapshot,
        account: null,
        friendsLeaderboard: [],
        globalLeaderboard: snapshot.globalLeaderboard.filter((entry) => !entry.isCurrentUser),
        holdings: [],
        progressEvents: [],
        trades: [],
      });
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

  return (
    <div className="mt-7 grid gap-10 pb-20 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-7">
        <section>
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex min-w-0 gap-4">
              <ChallengeIcon className="mt-1 h-12 w-12 shrink-0" subject={challenge ?? {}} />
              <div>
                <p className="max-w-2xl text-sm font-medium leading-6 text-zinc-400">
                  {challenge?.description}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              {account ? (
                <>
                  <Link className="rounded-lg bg-[#5EE9B4] px-4 py-2.5 text-sm font-semibold text-[#0B1426]" href={tradeHref}>
                    Trade now
                  </Link>
                  <button
                    className="rounded-lg border border-white/10 px-4 py-2.5 text-sm text-zinc-300 hover:border-white/20"
                    onClick={() => setShowLeaveWarning(true)}
                    type="button"
                  >
                    Leave
                  </button>
                </>
              ) : (
                <button
                  className="rounded-lg bg-[#5EE9B4] px-5 py-2.5 text-sm font-semibold text-[#0B1426] disabled:opacity-50"
                  disabled={isPending}
                  onClick={joinChallenge}
                  type="button"
                >
                  Enter challenge
                </button>
              )}
            </div>
          </div>
          {message ? (
            <p className="mt-4 rounded-lg border border-[#5EE9B4]/20 bg-[#5EE9B4]/[0.05] px-4 py-3 text-xs text-zinc-300">
              {message}
            </p>
          ) : null}
        </section>

        <section>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h3 className="text-2xl font-bold">Challenge account</h3>
            <span className="text-xs text-zinc-500">
              {snapshot.round ? `Ends ${new Date(snapshot.round.ends_at).toLocaleDateString()}` : "Dedicated paper ledger"}
            </span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-3">
            <Metric label="Current equity" value={money(equity)} strong />
            <Metric label="Cash" value={money(cash)} />
            <Metric label="Holdings" value={money(holdingsValue)} />
            <Metric label="Unrealized P/L" tone={unrealized >= 0 ? "up" : "down"} value={money(unrealized)} />
            <Metric label="Realized target" value={target ? money(target) : "Ranked score"} />
            <Metric label="Remaining objective" value={target ? money(remaining) : "Climb board"} />
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-2xl font-bold">Progression</h3>
              <p className="mt-1 text-xs text-zinc-500">
                {snapshot.completed ? "Complete. Reward collected." : snapshot.progress ?? "Place eligible trades to begin."}
              </p>
            </div>
            <span className="text-xl font-semibold text-[#5EE9B4]">
              {snapshot.completed ? "100%" : `${Math.round(progressPercent)}%`}
            </span>
          </div>
          <div className="mt-4 h-1.5 rounded-full bg-white/10">
            <div className="h-full rounded-full bg-[#5EE9B4]" style={{ width: `${snapshot.completed ? 100 : progressPercent}%` }} />
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Tag>{money(startingCash)} bankroll</Tag>
            <Tag>Market orders only</Tag>
            <Tag>Separate account</Tag>
            {challenge?.allowed_symbols?.slice(0, 5).map((symbol) => <Tag key={symbol}>{symbol}</Tag>)}
            {(challenge?.allowed_symbols?.length ?? 0) > 5 ? <Tag>+{(challenge?.allowed_symbols?.length ?? 0) - 5}</Tag> : null}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Ledger title="Open positions">
            {snapshot.holdings.length ? snapshot.holdings.map((holding) => (
              <Link
                className="flex justify-between py-3 text-sm"
                href={`/trade/${holding.symbol}?challenge=${encodeURIComponent(slug)}`}
                key={holding.id}
              >
                <span>
                  <span className="font-semibold">{holding.symbol}</span>
                  <span className="ml-2 text-xs text-zinc-500">{Number(holding.quantity ?? 0).toLocaleString()} sh</span>
                </span>
                <span>{money(Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0))}</span>
              </Link>
            )) : <Empty text="No open positions in this ledger." />}
          </Ledger>
          <Ledger title="Recent trades">
            {snapshot.trades.length ? snapshot.trades.slice(0, 6).map((trade) => (
              <div className="flex justify-between py-3 text-sm" key={trade.id}>
                <span>
                  <span className="font-semibold">{trade.side === "sell" ? "Sold" : "Bought"} {trade.symbol}</span>
                  <span className="ml-2 text-xs text-zinc-500">{Number(trade.quantity ?? 0).toLocaleString()} sh</span>
                </span>
                <span className={trade.side === "sell" ? "text-[#5EE9B4]" : ""}>
                  {money(Number(trade.total_amount ?? 0))}
                </span>
              </div>
            )) : <Empty text="Trades will form your timeline here." />}
          </Ledger>
        </div>

        <section>
          <h3 className="text-2xl font-bold">Progress timeline</h3>
          <div className="mt-4 space-y-1">
            {snapshot.progressEvents.length ? snapshot.progressEvents.slice(0, 5).map((event) => (
              <div className="flex items-center justify-between py-3 text-xs" key={event.id}>
                <span className="flex items-center gap-3 text-zinc-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5EE9B4]" />
                  {event.event_type === "joined"
                    ? "Challenge entered"
                    : event.event_type === "completed"
                      ? "Objective completed"
                      : "Trade recorded"}
                </span>
                <span className="text-zinc-500">
                  {Math.round(Number(event.progress_percent ?? 0))}% / {money(Number(event.equity ?? 0))}
                </span>
              </div>
            )) : <Empty text="Enter the challenge to start a progression timeline." />}
          </div>
        </section>

        <section>
          <h3 className="text-2xl font-bold">Completion rewards</h3>
          <div className="mt-4 flex items-center justify-between gap-4 py-2">
            <div className="flex items-center gap-3">
              <ChallengeIcon icon="medal" />
              <div>
                <p className="text-sm font-semibold">{challenge?.title} medal</p>
                <p className="text-xs text-zinc-500">Permanent collectible badge</p>
              </div>
            </div>
            <span className={`text-xs font-semibold ${snapshot.completed ? "text-[#5EE9B4]" : "text-zinc-500"}`}>
              {snapshot.completed ? "Collected" : "Locked"}
            </span>
          </div>
        </section>
      </div>

      <aside className="self-start divide-y divide-white/10 rounded-2xl bg-[#191D2D] p-5 [&>section]:py-6 [&>section:first-child]:pt-0 [&>section:last-child]:pb-0">
        <Panel title="Rank movement">
          <p className="text-3xl font-semibold text-[#5EE9B4]">{ownRank ? `#${ownRank}` : "--"}</p>
          <p className="mt-1 text-xs text-zinc-500">{account ? "Current board position" : "Join to earn a rank"}</p>
        </Panel>
        <Panel title="Leaderboard">
          {snapshot.globalLeaderboard.slice(0, 5).map((entry) => (
            <div className="flex justify-between py-2 text-xs" key={entry.rank}>
              <span className={entry.isCurrentUser ? "text-[#5EE9B4]" : "text-zinc-300"}>#{entry.rank} {entry.displayName}</span>
              <span className="text-zinc-500">{money(entry.totalEquity)}</span>
            </div>
          ))}
          {!snapshot.globalLeaderboard.length ? <Empty text="No ranked accounts yet." /> : null}
        </Panel>
        <Panel title="Friend comparison">
          {bestFriend ? (
            <div className="text-xs">
              <p className="text-zinc-300">{bestFriend.displayName}</p>
              <p className="mt-2 text-zinc-500">
                {money(Math.abs(equity - bestFriend.totalEquity))} {equity >= bestFriend.totalEquity ? "ahead" : "behind"}
              </p>
            </div>
          ) : (
            <p className="text-xs leading-5 text-zinc-500">Add a friend below to compare performance in this challenge.</p>
          )}
          <input
            className="mt-4 w-full border-b border-white/20 bg-transparent py-3 text-sm font-bold outline-none transition placeholder:text-zinc-600 focus:border-[#5EE9B4]"
            onChange={(event) => setFriendQuery(event.target.value)}
            placeholder="Find a trader"
            value={friendQuery}
          />
          {friendResults.slice(0, 3).map((profile) => (
            <button
              className="mt-2 flex w-full justify-between py-2 text-xs text-zinc-300 hover:text-[#5EE9B4]"
              key={profile.auth_user_id}
              onClick={() => profile.auth_user_id && requestFriend(profile.auth_user_id)}
              type="button"
            >
              {displayName(profile)} <span>Add</span>
            </button>
          ))}
        </Panel>
      </aside>

      {showLeaveWarning ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 px-5">
          <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0B1426] p-6">
            <h2 className="text-xl font-semibold">Leave challenge?</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-400">
              Your scoped balance, holdings, and timeline will be reset. Earned rewards remain.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button className="rounded-lg border border-white/10 px-4 py-2 text-sm" onClick={() => setShowLeaveWarning(false)} type="button">Cancel</button>
              <button
                className="rounded-lg border border-red-300/40 px-4 py-2 text-sm text-red-300"
                disabled={isPending}
                onClick={() => { setShowLeaveWarning(false); leaveChallenge(); }}
                type="button"
              >
                Leave
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function Metric({ label, strong, tone, value }: { label: string; strong?: boolean; tone?: "up" | "down"; value: string }) {
  return (
    <div className="min-h-24 p-4">
      <p className="text-xs font-semibold text-zinc-500">{label}</p>
      <p className={`mt-2 font-semibold ${strong ? "text-xl" : "text-base"} ${tone === "up" ? "text-[#5EE9B4]" : tone === "down" ? "text-red-300" : ""}`}>
        {value}
      </p>
    </div>
  );
}

function Tag({ children }: { children: ReactNode }) {
  return <span className="rounded-full border border-white/10 px-2.5 py-1.5 text-[11px] text-zinc-400">{children}</span>;
}

function Ledger({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section>
      <h3 className="text-2xl font-bold">{title}</h3>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Panel({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section>
      <h3 className="mb-4 text-lg font-bold">{title}</h3>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-3 text-xs text-zinc-500">{text}</p>;
}
