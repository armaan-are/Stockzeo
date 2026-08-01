import { logout } from "@/app/auth/actions";
import ChallengeModeBar from "@/app/trade/challenge-mode-bar";
import TradeDesk from "@/app/trade/trade-desk";
import AppSidebar from "@/components/app-sidebar";
import { ContentContainer } from "@/components/content-container";
import {
  ensurePrimaryCampusMembership,
  getCampusStatus,
} from "@/lib/campus/account";
import {
  getChallengeBySlug,
  getChallengeSnapshot,
} from "@/lib/challenges/account";
import type { ChallengeAccount } from "@/lib/challenges/types";
import { recordStockClick } from "@/lib/market/clicks";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { isAnonymousUser } from "@/lib/auth/guest";
import { emptyGuestAccountSnapshot } from "@/lib/guest/account";
import { createServiceClient } from "@/lib/supabase/service";
import type {
  AccountHolding,
  AccountPortfolio,
  AccountTrade,
} from "@/lib/trading/account";
import { getAccountSnapshot } from "@/lib/trading/account";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

function cleanSymbol(symbol: string) {
  return symbol.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, "");
}

function cleanChallengeSlug(slug?: string) {
  return slug?.trim().toLowerCase().replace(/[^a-z0-9-]/g, "") ?? "";
}

function toChallengePortfolio(account: ChallengeAccount): AccountPortfolio {
  return {
    cash_balance: account.cash_balance,
    daily_change_amount: 0,
    daily_change_percent: 0,
    net_contributions: 0,
    realized_gain_loss: account.realized_gain_loss,
    starting_balance: account.starting_cash,
    total_value: account.total_value,
    unrealized_gain_loss: account.unrealized_gain_loss,
  };
}

export default async function StockTradePage({
  params,
  searchParams,
}: {
  params: Promise<{ symbol: string }>;
  searchParams?: Promise<{ challenge?: string }>;
}) {
  const { symbol } = await params;
  const selectedSymbol = cleanSymbol(symbol);

  if (!selectedSymbol) {
    redirect("/trade");
  }

  await recordStockClick(selectedSymbol);

  const supabase = hasSupabaseConfig() ? await createClient() : null;
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  if (!user || isAnonymousUser(user)) {
    return (
      <main className="min-h-screen bg-[#0B1426] text-white">
        <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
          <AppSidebar current="trade" guestMode />
          <div className="min-w-0">
            <ContentContainer className="pb-28 pt-6 lg:pb-6">
              <header className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <nav
                    aria-label="Breadcrumb"
                    className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-zinc-500"
                  >
                    <Link className="hover:text-[#22c55e]" href="/">
                      Dashboard
                    </Link>
                    <span>/</span>
                    <Link className="hover:text-[#22c55e]" href="/trade">
                      Trade
                    </Link>
                    <span>/</span>
                    <span className="text-[#22c55e]">{selectedSymbol}</span>
                  </nav>
                  <h1 className="mt-2 text-3xl font-bold tracking-tight">
                    Trade {selectedSymbol}
                  </h1>
                </div>
                <Link
                  className="rounded-full bg-[#22c55e] px-4 py-2 text-sm font-black text-black"
                  href={`/login?mode=signup&next=${encodeURIComponent(`/trade/${selectedSymbol}`)}`}
                >
                  Save with an account
                </Link>
              </header>
              <TradeDesk
                guestMode
                initialAccount={emptyGuestAccountSnapshot()}
                initialSymbol={selectedSymbol}
              />
            </ContentContainer>
          </div>
        </div>
      </main>
    );
  }

  if (!supabase) throw new Error("Supabase client is unavailable.");

  const resolvedSearchParams = await searchParams;
  const challengeSlug = cleanChallengeSlug(resolvedSearchParams?.challenge);
  const service = challengeSlug ? createServiceClient() : null;
  if (service) await ensurePrimaryCampusMembership(service, user);
  const campus = service ? await getCampusStatus(service, user) : null;
  const challenge = challengeSlug
    ? await getChallengeBySlug(service as NonNullable<typeof service>, challengeSlug, campus?.campus?.id)
    : null;
  const challengeSnapshot = challenge
    ? await getChallengeSnapshot({
        campusId: campus?.campus?.id,
        challenge,
        service: service as NonNullable<typeof service>,
        session: supabase,
        userId: user.id,
      })
    : null;
  const account = challengeSnapshot
    ? {
        holdings: challengeSnapshot.holdings as unknown as AccountHolding[],
        portfolio: challengeSnapshot.account
          ? toChallengePortfolio(challengeSnapshot.account)
          : null,
        trades: challengeSnapshot.trades as unknown as AccountTrade[],
      }
    : await getAccountSnapshot(supabase, user.id);

  return (
    <main className="min-h-screen bg-[#0B1426] text-white">
      <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
        <AppSidebar current="trade" />

        <div className="min-w-0">
          {challengeSnapshot ? (
            <ChallengeModeBar
              challengeSlug={challengeSlug}
              challengeTitle={challenge?.title ?? undefined}
              exitHref={`/trade/${selectedSymbol}`}
            />
          ) : null}

          <ContentContainer className="pb-28 pt-6 lg:pb-6">
          <header className="flex items-center justify-between gap-4">
            <div>
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-zinc-500"
              >
                <Link className="hover:text-[#22c55e]" href="/dashboard">
                  Dashboard
                </Link>
                <span>/</span>
                <Link
                  className="hover:text-[#22c55e]"
                  href={
                    challengeSnapshot
                      ? `/trade?challenge=${encodeURIComponent(challengeSlug)}`
                      : "/trade"
                  }
                >
                  Trade
                </Link>
                <span>/</span>
                <span className="text-[#22c55e]">{selectedSymbol}</span>
              </nav>
              <h1 className="mt-2 text-3xl font-bold tracking-tight">
                Trade {selectedSymbol}
              </h1>
            </div>
            <form action={logout}>
              <button
                className="rounded-full border border-white/15 px-4 py-2 text-sm font-bold text-zinc-200 hover:bg-white/10"
                type="submit"
              >
                Logout
              </button>
            </form>
          </header>

          <TradeDesk
            challengeSlug={challengeSnapshot ? challengeSlug : undefined}
            initialAccount={account}
            initialSymbol={selectedSymbol}
          />
          </ContentContainer>
        </div>
      </div>
    </main>
  );
}
