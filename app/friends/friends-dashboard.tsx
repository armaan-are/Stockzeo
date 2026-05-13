"use client";

import type { AccountTrade } from "@/lib/trading/account";
import { useEffect, useState, useTransition } from "react";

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

type FriendTrade = AccountTrade & {
  user_id: string | null;
};

function displayName(profile?: Profile | null) {
  const fullName = [profile?.["First Name"], profile?.["Last Name"]]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");

  return fullName || profile?.email || "Trader";
}

function initials(profile?: Profile | null) {
  return displayName(profile).slice(0, 2).toUpperCase();
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 2,
    style: "currency",
  }).format(value);
}

export default function FriendsDashboard({
  friends,
  incomingRequests,
  outgoingRequests,
  profileById,
  trades,
}: {
  friends: Profile[];
  incomingRequests: Friendship[];
  outgoingRequests: Friendship[];
  profileById: Record<string, Profile>;
  trades: FriendTrade[];
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [notice, setNotice] = useState("");
  const [visibleIncoming, setVisibleIncoming] = useState(incomingRequests);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let ignore = false;

    async function search() {
      if (query.trim().length < 2) {
        setResults([]);
        return;
      }

      const response = await fetch(
        `/api/friends/search?q=${encodeURIComponent(query)}`
      );
      const data = (await response.json()) as { results?: Profile[] };

      if (!ignore) {
        setResults(response.ok ? data.results ?? [] : []);
      }
    }

    const timeout = window.setTimeout(search, 250);

    return () => {
      ignore = true;
      window.clearTimeout(timeout);
    };
  }, [query]);

  function requestFriend(targetUserId: string) {
    startTransition(async () => {
      const response = await fetch("/api/friends/request", {
        body: JSON.stringify({ targetUserId }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (response.ok) {
        setQuery("");
        setResults([]);
        setNotice("Friend request sent.");
      }
    });
  }

  function respond(friendshipId: number, status: "accepted" | "declined") {
    startTransition(async () => {
      const response = await fetch("/api/friends/respond", {
        body: JSON.stringify({ friendshipId, status }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (response.ok) {
        setVisibleIncoming((requests) =>
          requests.filter((request) => request.id !== friendshipId)
        );
        setNotice(status === "accepted" ? "Friend request accepted." : "Request declined.");
      }
    });
  }

  return (
    <div className="mt-8 grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section>
        <section className="border-b border-white/10 pb-8">
          <h2 className="max-w-3xl text-5xl font-semibold tracking-tight text-[#1D8B6B] sm:text-6xl">
            Your trading circle
          </h2>
          <p className="mt-4 max-w-2xl text-lg font-semibold leading-7 text-zinc-400">
            Add friends, manage requests, and keep an eye on the trades your
            network is making.
          </p>
        </section>

        <section className="py-8">
          <h2 className="text-2xl font-bold">Friend activity</h2>
          <div className="mt-5 divide-y divide-white/10">
            {trades.length ? (
              trades.map((trade) => {
                const profile = trade.user_id ? profileById[trade.user_id] : null;

                return (
                  <article
                    className="grid gap-3 py-5 md:grid-cols-[minmax(0,1fr)_110px_130px_120px]"
                    key={trade.id}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-300 text-xs font-black text-black">
                        {initials(profile)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-black">
                          {displayName(profile)}
                        </span>
                        <span className="block truncate text-xs font-semibold text-zinc-500">
                          {trade.created_at
                            ? new Date(trade.created_at).toLocaleString()
                            : "No date"}
                        </span>
                      </span>
                    </div>
                    <p className="font-black">{trade.symbol}</p>
                    <p className="font-bold text-zinc-400">
                      {Number(trade.quantity ?? 0).toLocaleString()} sh
                    </p>
                    <p
                      className={`font-black ${
                        trade.side === "sell" ? "text-emerald-300" : "text-zinc-100"
                      }`}
                    >
                      {trade.side === "sell" ? "Sold" : "Bought"}{" "}
                      {formatCurrency(Number(trade.total_amount ?? 0))}
                    </p>
                  </article>
                );
              })
            ) : (
              <p className="py-8 text-sm font-semibold text-zinc-500">
                Friend trades will appear after accepted friends place orders
                and the friend-trade RLS policy is installed.
              </p>
            )}
          </div>
        </section>

        <section className="py-8">
          <h2 className="text-2xl font-bold">Friends list</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {friends.length ? (
              friends.map((friend) => (
                <article
                  className="flex items-center justify-between gap-4 rounded-[14px] bg-white/[0.04] p-4"
                  key={friend.auth_user_id}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-300 text-xs font-black text-black">
                      {initials(friend)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-black">
                        {displayName(friend)}
                      </span>
                      <span className="block truncate text-xs font-semibold text-zinc-500">
                        {friend.email}
                      </span>
                    </span>
                  </span>
                </article>
              ))
            ) : (
              <p className="text-sm font-semibold text-zinc-500">
                No accepted friends yet.
              </p>
            )}
          </div>
        </section>
      </section>

      <aside className="space-y-6">
        <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
          <h2 className="text-lg font-bold">Find friends</h2>
          <input
            className="mt-4 w-full border-b border-white/20 bg-transparent py-3 text-sm font-bold outline-none transition placeholder:text-zinc-600 focus:border-emerald-300"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name or email"
            value={query}
          />
          <div className="mt-4 space-y-3">
            {results.map((profile) => (
              <button
                className="flex w-full items-center justify-between gap-3 rounded-xl bg-white/[0.04] p-3 text-left transition hover:bg-white/[0.08]"
                disabled={isPending || !profile.auth_user_id}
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
            {notice ? (
              <p className="rounded-xl bg-black/20 p-3 text-sm font-bold text-zinc-200">
                {notice}
              </p>
            ) : null}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
          <h2 className="text-lg font-bold">Friend requests</h2>
          <div className="mt-4 space-y-3">
            {visibleIncoming.length ? (
              visibleIncoming.map((request) => {
                const profile = request.requester_id
                  ? profileById[request.requester_id]
                  : null;

                return (
                  <article className="rounded-xl bg-white/[0.04] p-3" key={request.id}>
                    <p className="text-sm font-black">{displayName(profile)}</p>
                    <p className="mt-1 truncate text-xs font-semibold text-zinc-500">
                      {profile?.email}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        className="rounded-full bg-emerald-300 px-3 py-1.5 text-xs font-black text-black"
                        onClick={() => respond(request.id, "accepted")}
                        type="button"
                      >
                        Accept
                      </button>
                      <button
                        className="rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-black text-zinc-300"
                        onClick={() => respond(request.id, "declined")}
                        type="button"
                      >
                        Decline
                      </button>
                    </div>
                  </article>
                );
              })
            ) : (
              <p className="text-sm font-semibold text-zinc-500">
                No incoming requests.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
          <h2 className="text-lg font-bold">Sent requests</h2>
          <div className="mt-4 space-y-3">
            {outgoingRequests.length ? (
              outgoingRequests.map((request) => {
                const profile = request.addressee_id
                  ? profileById[request.addressee_id]
                  : null;

                return (
                  <article className="rounded-xl bg-white/[0.04] p-3" key={request.id}>
                    <p className="text-sm font-black">{displayName(profile)}</p>
                    <p className="mt-1 text-xs font-semibold text-zinc-500">
                      Pending
                    </p>
                  </article>
                );
              })
            ) : (
              <p className="text-sm font-semibold text-zinc-500">
                No sent requests.
              </p>
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}
