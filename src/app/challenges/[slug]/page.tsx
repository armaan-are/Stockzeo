import { logout } from "@/app/auth/actions";
import ChallengeDetail from "@/app/challenges/[slug]/challenge-detail";
import AppSidebar from "@/components/app-sidebar";
import { AppContent } from "@/components/content-container";
import {
  ensurePrimaryCampusMembership,
  getCampusStatus,
} from "@/lib/campus/account";
import {
  getChallengeBySlug,
  getChallengeSnapshot,
} from "@/lib/challenges/account";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

export const dynamic = "force-dynamic";

function cleanSlug(slug: string) {
  return slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
}

export default async function ChallengeDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!hasSupabaseConfig()) {
    redirect("/login");
  }

  const { slug } = await params;
  const selectedSlug = cleanSlug(slug);

  if (!selectedSlug) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const service = createServiceClient();
  await ensurePrimaryCampusMembership(service, user);
  const campus = await getCampusStatus(service, user);
  const challengeResult = await getChallengeBySlug(
    service,
    selectedSlug,
    campus.campus?.id
  ).then(
    (data) => ({ data, error: "" }),
    (error: Error) => ({ data: null, error: error.message })
  );
  const challenge = challengeResult.data;

  if (!challenge && !challengeResult.error) {
    notFound();
  }

  const snapshotResult = challenge
    ? await getChallengeSnapshot({
        challenge,
        campusId: campus.campus?.id,
        service,
        session: supabase,
        userId: user.id,
      }).then(
        (data) => ({ data, error: "" }),
        (error: Error) => ({ data: null, error: error.message })
      )
    : { data: null, error: "" };
  const snapshot = snapshotResult.data;
  const setupError = challengeResult.error || snapshotResult.error;
  const challengeTitle = challenge?.title ?? "Challenge";
  const pageTitle = /challenge$/i.test(challengeTitle)
    ? challengeTitle
    : `${challengeTitle} Challenge`;

  return (
    <main className="min-h-screen bg-[#0B1426] text-white font-bold">
      <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
        <AppSidebar current="challenges" />

        <AppContent>
          <header className="flex items-center justify-between gap-4">
            <div>
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-2 text-xs font-bold text-zinc-500"
              >
                <Link className="hover:text-[#22c55e]" href="/dashboard">
                  Dashboard
                </Link>
                <span>/</span>
                <Link className="hover:text-[#22c55e]" href="/challenges">
                  Challenges
                </Link>
                <span>/</span>
                <span className="text-zinc-300">
                  {pageTitle}
                </span>
              </nav>
              <h1 className="mt-2 text-5xl font-semibold tracking-tight sm:text-6xl">
                {pageTitle}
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

          {setupError || !snapshot ? (
            <section className="mt-10 max-w-3xl border-y border-yellow-400/20 py-6">
              <p className="text-lg font-black text-yellow-100">
                Challenge workspace is not ready yet.
              </p>
              <p className="mt-3 text-sm font-semibold leading-6 text-yellow-100/80">
                Apply the pending Supabase migrations, then refresh this page.
              </p>
              {setupError ? (
                <p className="mt-4 text-xs font-bold text-yellow-100/70">
                  {setupError}
                </p>
              ) : null}
            </section>
          ) : (
            <ChallengeDetail initialSnapshot={snapshot} slug={selectedSlug} />
          )}
        </AppContent>
      </div>
    </main>
  );
}
