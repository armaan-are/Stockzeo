import { logout } from "@/app/auth/actions";
import AccountDashboard from "@/app/account/account-dashboard";
import AppSidebar from "@/components/app-sidebar";
import { AppContent } from "@/components/content-container";
import type { FriendProfile, Friendship } from "@/lib/challenges/types";
import { getLinkedAuthProviders } from "@/lib/auth/linked-providers";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { getAccountSnapshot } from "@/lib/trading/account";
import { refreshPortfolioMarketSnapshot } from "@/lib/trading/portfolio-refresh";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

type PortfolioHistoryPoint = {
  cash_balance: number | null;
  recorded_on: string | null;
  total_value: number | null;
};

export default async function PortfolioPage() {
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

  const [profileResult, snapshot, historyResult, friendshipsResult] =
    await Promise.all([
      supabase
        .from("users")
        .select('auth_user_id,email,"First Name","Last Name"')
        .eq("auth_user_id", user.id)
        .maybeSingle(),
      getAccountSnapshot(supabase, user.id),
      supabase
        .from("portfolio_history")
        .select("recorded_on,total_value,cash_balance")
        .eq("user_id", user.id)
        .order("recorded_on", { ascending: true })
        .limit(1000),
      supabase
        .from("friendships")
        .select("id,requester_id,addressee_id,status,created_at,updated_at")
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`),
    ]);

  const refreshedSnapshot = await refreshPortfolioMarketSnapshot({
    holdings: snapshot.holdings,
    portfolio: snapshot.portfolio,
    supabase,
    userId: user.id,
  });
  const account = {
    ...snapshot,
    holdings: refreshedSnapshot.holdings,
    portfolio: refreshedSnapshot.portfolio,
  };
  const friendships = (friendshipsResult.data ?? []) as Friendship[];
  const setupErrors = [
    profileResult.error?.message,
    historyResult.error?.message,
    friendshipsResult.error?.message,
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-[#0B1426] text-white font-bold">
      <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
        <AppSidebar current="portfolio" />

        <AppContent width="app">
          <header className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">
                Account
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
                Account extras are not fully ready.
              </p>
              <p className="mt-3 text-sm font-semibold leading-6 text-yellow-100/80">
                Run the latest challenge SQL for friend profile views and friend
                policies.
              </p>
              <p className="mt-4 text-xs font-bold text-yellow-100/70">
                {setupErrors.join(" ")}
              </p>
            </section>
          ) : (
            <AccountDashboard
              account={account}
              friendships={friendships}
              history={(historyResult.data ?? []) as PortfolioHistoryPoint[]}
              linkedAuthProviders={getLinkedAuthProviders(user)}
              profile={profileResult.data as FriendProfile | null}
              userId={user.id}
            />
          )}
        </AppContent>
      </div>
    </main>
  );
}
