import { logout } from "@/app/auth/actions";
import AppSidebar from "@/components/app-sidebar";
import { ChallengeIcon, getAchievementIconKey } from "@/components/challenge-icon";
import { AppContent } from "@/components/content-container";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

type Achievement = {
  description: string | null;
  display_order: number | null;
  icon: string | null;
  id: number;
  name: string | null;
  slug: string | null;
};

type UserAchievement = {
  achieved_at: string | null;
  achievement_id: number | null;
};

export default async function AchievementsPage() {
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

  const [achievementsResult, userAchievementsResult] = await Promise.all([
    supabase
      .from("achievements")
      .select("id,slug,name,description,icon,display_order")
      .order("display_order", { ascending: true }),
    supabase
      .from("user_achievements")
      .select("achievement_id,achieved_at")
      .eq("user_id", user.id),
  ]);
  const achievements = (achievementsResult.data ?? []) as Achievement[];
  const unlocked = new Map(
    ((userAchievementsResult.data ?? []) as UserAchievement[])
      .filter((item) => item.achievement_id !== null)
      .map((item) => [item.achievement_id as number, item.achieved_at])
  );
  const progressPercent = achievements.length
    ? Math.round((unlocked.size / achievements.length) * 100)
    : 0;

  return (
    <main className="min-h-screen bg-[#0B1426] pb-24 text-white font-bold lg:pb-0">
      <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
        <AppSidebar current="achievements" />
        <AppContent>
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                Achievements
              </h1>
              <p className="mt-3 max-w-2xl text-sm font-semibold leading-6 text-zinc-500">
                Milestones unlock as your paper-trading account becomes more
                complete.
              </p>
            </div>
            <form action={logout}>
              <button
                className="rounded-full border border-white/15 px-4 py-2 text-sm text-zinc-200 transition hover:bg-white/10"
                type="submit"
              >
                Logout
              </button>
            </form>
          </header>

          <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5" aria-label="Achievement progress">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-zinc-400">Unlocked</p>
                <p className="mt-1 text-3xl font-black">{unlocked.size} of {achievements.length}</p>
              </div>
              <p className="text-sm font-black text-[#22c55e]">{progressPercent}% complete</p>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#22c55e]" style={{ width: `${progressPercent}%` }} />
            </div>
          </section>

          <section className="mt-6 border border-white/10">
            {achievements.map((achievement) => {
              const unlockedAt = unlocked.get(achievement.id);

              return (
                <article
                  className={`grid gap-4 border-b border-white/[0.07] p-4 last:border-b-0 sm:grid-cols-[40px_minmax(190px,1fr)_minmax(180px,1.4fr)_110px] sm:items-center ${
                    unlockedAt ? "" : "opacity-60"
                  }`}
                  key={achievement.id}
                >
                  <ChallengeIcon
                    className="h-9 w-9"
                    icon={getAchievementIconKey(achievement.icon, achievement.slug)}
                  />
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold">
                      {achievement.name || "Achievement"}
                    </h2>
                  </div>
                  <div>
                    <p className="line-clamp-2 text-xs font-medium leading-5 text-zinc-400">
                      {achievement.description || "Complete more account activity to unlock this."}
                    </p>
                  </div>
                  <p className="text-right text-[11px] font-semibold uppercase tracking-[0.14em] text-[#22c55e]">
                    {unlockedAt
                      ? `Unlocked ${new Date(unlockedAt).toLocaleDateString()}`
                      : "Locked"}
                  </p>
                </article>
              );
            })}
            {!achievements.length ? (
              <div className="p-6 text-sm font-semibold text-zinc-400">
                <p>Achievements are temporarily unavailable.</p>
                <Link className="mt-3 inline-flex text-[#22c55e]" href="/trade">Keep practicing with a simulated trade</Link>
              </div>
            ) : null}
          </section>
        </AppContent>
      </div>
    </main>
  );
}
