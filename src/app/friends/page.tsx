import { logout } from "@/app/auth/actions";
import FriendsDashboard from "@/app/friends/friends-dashboard";
import AppSidebar from "@/components/app-sidebar";
import { AppContent } from "@/components/content-container";
import type { FriendProfile, Friendship } from "@/lib/challenges/types";
import { createServiceClient } from "@/lib/supabase/service";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { PUBLIC_FRIEND_PROFILE_SELECT } from "@/lib/friends/public-profile";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

type FriendTrade = {
  created_at: string | null;
  id: number;
  price: number | null;
  quantity: number | null;
  side: string | null;
  symbol: string | null;
  total_amount: number | null;
  user_id: string | null;
};

export default async function FriendsPage() {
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

  const service = createServiceClient();
  const friendshipsResult = await supabase
    .from("friendships")
    .select("id,requester_id,addressee_id,status,created_at,updated_at")
    .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
  const friendships = (friendshipsResult.data ?? []) as Friendship[];
  const friendIds = friendships
    .filter((friendship) => friendship.status === "accepted")
    .map((friendship) =>
      friendship.requester_id === user.id
        ? friendship.addressee_id
        : friendship.requester_id
    )
    .filter((id): id is string => Boolean(id));
  const requestProfileIds = friendships
    .flatMap((friendship) => [friendship.requester_id, friendship.addressee_id])
    .filter((id): id is string => Boolean(id && id !== user.id));
  const profileIds = Array.from(new Set([...friendIds, ...requestProfileIds]));
  const [profilesResult, tradesResult] = await Promise.all([
    profileIds.length
      ? service
          .from("users")
          .select(PUBLIC_FRIEND_PROFILE_SELECT)
          .in("auth_user_id", profileIds)
      : Promise.resolve({ data: [], error: null }),
    friendIds.length
      ? supabase
          .from("trades")
          .select("id,user_id,symbol,side,quantity,price,total_amount,created_at")
          .in("user_id", friendIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);
  const profiles = ((profilesResult.data ?? []) as FriendProfile[]).filter(
    (profile) => profile.auth_user_id
  );
  const profileById = Object.fromEntries(
    profiles.map((profile) => [profile.auth_user_id as string, profile])
  );
  const setupErrors = [
    friendshipsResult.error,
    profilesResult.error,
    tradesResult.error,
  ].filter(Boolean);

  if (setupErrors.length) {
    console.error("[friends] Unable to load all friend data.", setupErrors);
  }

  return (
    <main className="min-h-screen bg-[#0B1426] text-white font-bold">
      <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
        <AppSidebar current="friends" />

        <AppContent>
          <header className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
                Friends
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

          {setupErrors.length ? (
            <section className="mt-10 max-w-3xl border-y border-yellow-400/20 py-6">
              <p className="text-lg font-black text-yellow-100">
                Friends data is not fully ready.
              </p>
              <p className="mt-3 text-sm font-semibold leading-6 text-yellow-100/80">
                Apply the pending Supabase migrations so accepted friends can
                read friend activity.
              </p>
            </section>
          ) : (
            <FriendsDashboard
              acceptedFriendships={friendships.filter(
                (friendship) => friendship.status === "accepted"
              )}
              incomingRequests={friendships.filter(
                (friendship) =>
                  friendship.status === "pending" &&
                  friendship.addressee_id === user.id
              )}
              outgoingRequests={friendships.filter(
                (friendship) =>
                  friendship.status === "pending" &&
                  friendship.requester_id === user.id
              )}
              profileById={profileById}
              trades={(tradesResult.data ?? []) as FriendTrade[]}
              userId={user.id}
            />
          )}
        </AppContent>
      </div>
    </main>
  );
}
