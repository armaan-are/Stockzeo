import { logout } from "@/app/auth/actions";
import AppSidebar from "@/components/app-sidebar";
import { AppContent } from "@/components/content-container";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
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

  return (
    <main className="min-h-screen bg-[#0B1426] pb-24 text-white font-bold lg:pb-0">
      <div className="grid min-h-screen lg:h-screen lg:grid-cols-[240px_1fr] lg:overflow-hidden">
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

          <section className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {achievements.map((achievement) => {
              const unlockedAt = unlocked.get(achievement.id);

              return (
                <article
                  className={`flex aspect-square flex-col justify-between rounded-[16px] border border-white/10 bg-white/[0.05] p-5 ${
                    unlockedAt ? "" : "opacity-60"
                  }`}
                  key={achievement.id}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#579EBF] text-sm font-black text-black">
                    {achievement.icon || "SZ"}
                  </div>
                  <div>
                    <h2 className="text-2xl font-black leading-tight">
                      {achievement.name || "Achievement"}
                    </h2>
                    <p className="mt-3 line-clamp-3 text-sm font-semibold leading-6 text-zinc-400">
                      {achievement.description || "Complete more account activity to unlock this."}
                    </p>
                  </div>
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-emerald-300">
                    {unlockedAt
                      ? `Unlocked ${new Date(unlockedAt).toLocaleDateString()}`
                      : "Locked"}
                  </p>
                </article>
              );
            })}
            {!achievements.length ? (
              <p className="text-sm font-semibold text-zinc-500">
                Run the MVP Supabase SQL script to seed achievements.
              </p>
            ) : null}
          </section>
        </AppContent>
      </div>
    </main>
  );
}
