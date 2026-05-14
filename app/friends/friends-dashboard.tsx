"use client";

import type { AccountTrade } from "@/lib/trading/account";
import type { ReactNode } from "react";
import { useEffect, useState, useTransition } from "react";

type Profile = {
  auth_user_id: string | null;
  email: string | null;
  "First Name": string | null;
  "Last Name": string | null;
};

type Friendship = {
  addressee_id: string | null;
  created_at: string | null;
  id: number;
  requester_id: string | null;
  status: string | null;
  updated_at: string | null;
};

type FriendTrade = AccountTrade & {
  user_id: string | null;
};

function displayName(profile?: Profile | null) {
  const fullName = [profile?.["First Name"], profile?.["Last Name"]]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");

  return fullName || "Trader";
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

function formatDate(value?: string | null) {
  if (!value) {
    return "Unknown";
  }

  return new Date(value).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getFriendId(friendship: Friendship, userId: string) {
  return friendship.requester_id === userId
    ? friendship.addressee_id
    : friendship.requester_id;
}

export default function FriendsDashboard({
  acceptedFriendships,
  incomingRequests,
  outgoingRequests,
  profileById,
  trades,
  userId,
}: {
  acceptedFriendships: Friendship[];
  incomingRequests: Friendship[];
  outgoingRequests: Friendship[];
  profileById: Record<string, Profile>;
  trades: FriendTrade[];
  userId: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [notice, setNotice] = useState("");
  const [visibleIncoming, setVisibleIncoming] = useState(incomingRequests);
  const [visibleFriendships, setVisibleFriendships] = useState(acceptedFriendships);
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [showAllFriends, setShowAllFriends] = useState(false);
  const [isPending, startTransition] = useTransition();
  const friendEntries = visibleFriendships
    .map((friendship) => {
      const friendId = getFriendId(friendship, userId);

      if (!friendId) {
        return null;
      }

      return {
        addedAt: friendship.updated_at ?? friendship.created_at,
        friendship,
        friendId,
        profile: profileById[friendId],
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  const activeFriendIds = new Set(friendEntries.map((entry) => entry.friendId));
  const friendTrades = trades.filter((trade) =>
    trade.user_id ? activeFriendIds.has(trade.user_id) : false
  );
  const recentTrades = friendTrades.slice(0, 20);
  const visibleFriends = friendEntries.slice(0, 20);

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
        if (status === "accepted") {
          const acceptedRequest = visibleIncoming.find(
            (request) => request.id === friendshipId
          );

          if (acceptedRequest) {
            setVisibleFriendships((friendships) => [
              ...friendships,
              {
                ...acceptedRequest,
                status: "accepted",
                updated_at: new Date().toISOString(),
              },
            ]);
          }
        }
        setNotice(status === "accepted" ? "Friend request accepted." : "Request declined.");
      }
    });
  }

  function removeFriend(friendshipId: number) {
    startTransition(async () => {
      const response = await fetch("/api/friends/remove", {
        body: JSON.stringify({ friendshipId }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      if (response.ok) {
        setVisibleFriendships((friendships) =>
          friendships.filter((friendship) => friendship.id !== friendshipId)
        );
        setNotice("Friend removed.");
      }
    });
  }

  function renderActivity(trade: FriendTrade) {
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
              {trade.created_at ? new Date(trade.created_at).toLocaleString() : "No date"}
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
  }

  function renderFriend(entry: (typeof friendEntries)[number]) {
    return (
      <article
        className="flex items-center justify-between gap-4 rounded-[14px] bg-white/[0.04] p-4"
        key={entry.friendship.id}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-300 text-xs font-black text-black">
            {initials(entry.profile)}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-black">
              {displayName(entry.profile)}
            </span>
            <span className="block truncate text-xs font-semibold text-zinc-500">
              Date Added: {formatDate(entry.addedAt)}
            </span>
          </span>
        </span>
        <button
          aria-label={`Remove ${displayName(entry.profile)}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-lg leading-none text-zinc-400 transition hover:bg-red-400/15 hover:text-red-200"
          disabled={isPending}
          onClick={() => removeFriend(entry.friendship.id)}
          type="button"
        >
          ×
        </button>
      </article>
    );
  }

  return (
    <>
      <div className="mt-8 grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section>
        <section className="border-b border-white/10 pb-8">
          <p className="mt-4 max-w-2xl text-lg font-semibold leading-7 text-zinc-400">
            Add friends, manage requests, and keep an eye on the trades your
            network is making.
          </p>
        </section>

        <section className="py-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">Friend activity</h2>
            {friendTrades.length > 20 ? (
              <button
                className="rounded-full bg-white/[0.06] px-4 py-2 text-xs font-black text-[#579EBF] transition hover:bg-white/[0.1]"
                onClick={() => setShowAllActivity(true)}
                type="button"
              >
                View all
              </button>
            ) : null}
          </div>
          <div className="mt-5 divide-y divide-white/10">
            {recentTrades.length ? (
              recentTrades.map(renderActivity)
            ) : (
              <p className="py-8 text-sm font-semibold text-zinc-500">
                Friend trades will appear after accepted friends place orders
                and the friend-trade RLS policy is installed.
              </p>
            )}
          </div>
        </section>

        <section className="py-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">Friends list</h2>
            {friendEntries.length > 20 ? (
              <button
                className="rounded-full bg-white/[0.06] px-4 py-2 text-xs font-black text-[#579EBF] transition hover:bg-white/[0.1]"
                onClick={() => setShowAllFriends(true)}
                type="button"
              >
                View all
              </button>
            ) : null}
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {visibleFriends.length ? (
              visibleFriends.map(renderFriend)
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
                    Trader profile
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
                      Incoming request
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
      {showAllActivity ? (
        <FriendsModal title="All friend activity" onClose={() => setShowAllActivity(false)}>
          <div className="divide-y divide-white/10">
            {friendTrades.length ? friendTrades.map(renderActivity) : null}
          </div>
        </FriendsModal>
      ) : null}
      {showAllFriends ? (
        <FriendsModal title="All friends" onClose={() => setShowAllFriends(false)}>
          <div className="grid gap-4 md:grid-cols-2">
            {friendEntries.map(renderFriend)}
          </div>
        </FriendsModal>
      ) : null}
    </>
  );
}

function FriendsModal({
  children,
  onClose,
  title,
}: {
  children: ReactNode;
  onClose: () => void;
  title: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-5">
      <section className="max-h-[82vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-white/10 bg-[#0B1426] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold">{title}</h2>
          <button
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.08] text-xl text-zinc-300 transition hover:bg-white/[0.12] hover:text-white"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </section>
    </div>
  );
}
