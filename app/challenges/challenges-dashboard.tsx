import ChallengeSearchBar from "./challenge-search-bar";
import type {
  ChallengeAccount,
  ChallengeDefinition,
  ChallengeLeaderboardEntry,
} from "@/lib/challenges/types";
import Link from "next/link";

type Achievement = {
  description: string | null;
  display_order: number | null;
  icon: string | null;
  id: number;
  name: string | null;
};

type UserAchievement = {
  achieved_at: string | null;
  achievement_id: number | null;
};

function formatCurrency(value: number, digits = 2) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: digits,
    style: "currency",
  }).format(value);
}

function formatPercent(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function getChallengeStats(
  challenge: ChallengeDefinition,
  account?: ChallengeAccount
) {
  const startingCash = Number(challenge.starting_cash ?? 100);
  const totalValue = Number(account?.total_value ?? startingCash);
  const gainLoss = totalValue - startingCash;

  return {
    gainLoss,
    returnPercent: startingCash > 0 ? (gainLoss / startingCash) * 100 : 0,
    startingCash,
    totalValue,
  };
}

export default function ChallengesDashboard({
  accountsByChallengeId,
  achievements,
  challenges,
  leaderboardsByChallengeId,
  userAchievements,
}: {
  accountsByChallengeId: Map<number, ChallengeAccount>;
  achievements: Achievement[];
  challenges: ChallengeDefinition[];
  leaderboardsByChallengeId: Map<number, ChallengeLeaderboardEntry[]>;
  userAchievements: UserAchievement[];
}) {
  const featuredChallenge = challenges[0];
  const featuredAccount = featuredChallenge
    ? accountsByChallengeId.get(featuredChallenge.id)
    : undefined;
  const topChallenges = [...challenges]
    .sort((left, right) => {
      const leftParticipants = leaderboardsByChallengeId.get(left.id)?.length ?? 0;
      const rightParticipants = leaderboardsByChallengeId.get(right.id)?.length ?? 0;

      return rightParticipants - leftParticipants;
    })
    .slice(0, 4);
  const activeChallenges = challenges.slice(0, 5);
  const featuredLeaders = featuredChallenge
    ? leaderboardsByChallengeId.get(featuredChallenge.id) ?? []
    : [];
  const unlockedAchievements = new Map(
    userAchievements
      .filter((achievement) => achievement.achievement_id !== null)
      .map((achievement) => [
        achievement.achievement_id as number,
        achievement.achieved_at,
      ])
  );

  return (
    <div className="mt-6 grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section>
                            <div className="pb-8">
          <ChallengeSearchBar />
        </div>
        <section className="py-8">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-center">

            <div>
              <h2 className="max-w-3xl text-5xl font-semibold tracking-tight sm:text-6xl">
                Trade with a smaller bankroll and a sharper scoreboard.
              </h2>
              <p className="mt-5 max-w-2xl text-lg font-semibold leading-8 text-zinc-400">
                Challenges give every trader a separate cash pool, separate
                holdings, and separate trade history. The goal is simple: grow
                the challenge bankroll without touching your main portfolio.
              </p>
            </div>

            <div className="relative overflow-hidden rounded-[18px] border border-white/10 bg-[#091224] p-5">
              <div className="grid gap-3">
                {[
                  ["01", "Earnings Sprint", "+12.8%", "$280.44"],
                  ["02", "$100 Heat", "+7.4%", "$107.40"],
                  ["03", "Mega Cap Climb", "+3.1%", "$515.50"],
                ].map(([rank, title, change, value]) => (
                  <div
                    className="grid grid-cols-[44px_1fr_78px] items-center gap-3 rounded-xl border border-white/10 bg-white/[0.05] p-3"
                    key={rank}
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-lg bg-[#579EBF] text-sm font-black text-black">
                      {rank}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-black">
                        {title}
                      </span>
                      <span className="mt-1 block h-1.5 rounded-full bg-white/10">
                        <span
                          className="block h-full rounded-full bg-emerald-300"
                          style={{ width: rank === "01" ? "82%" : rank === "02" ? "64%" : "46%" }}
                        />
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block text-sm font-black text-emerald-300">
                        {change}
                      </span>
                      <span className="text-xs font-bold text-zinc-500">
                        {value}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {["Separate cash", "Live ranks", "Clean history"].map((label) => (
                  <div className="rounded-xl bg-black/24 p-3" key={label}>
                    <p className="text-xs font-black uppercase tracking-[0.12em] text-zinc-500">
                      {label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>



        {featuredChallenge ? (
          <section className="py-8">
            <h2 className="text-2xl font-bold">Featured challenge</h2>
            <div className="mt-5 max-w-5xl">
              <ChallengeCard
                account={featuredAccount}
                challenge={featuredChallenge}
                featured
                rank={1}
              />
            </div>
          </section>
        ) : null}

        <section className="py-8">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-2xl font-bold">Top challenges</h2>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {topChallenges.map((challenge, index) => (
              <ChallengeCard
                account={accountsByChallengeId.get(challenge.id)}
                challenge={challenge}
                key={challenge.id}
                rank={index + 1}
              />
            ))}
          </div>
        </section>

        <section className="py-8">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-2xl font-bold">Active challenges</h2>
            {challenges.length > 5 ? (
              <a
                className="rounded-full bg-white/[0.06] px-4 py-2 text-xs font-black text-zinc-300 transition hover:bg-white/[0.1]"
                href="#all-challenges"
              >
                See all
              </a>
            ) : null}
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {activeChallenges.map((challenge, index) => (
              <ChallengeCard
                account={accountsByChallengeId.get(challenge.id)}
                challenge={challenge}
                key={challenge.id}
                rank={index + 1}
              />
            ))}
            {!challenges.length ? (
              <p className="py-8 text-sm font-semibold text-zinc-500">
                Run the challenge SQL to seed your first challenge.
              </p>
            ) : null}
          </div>
        </section>

        {challenges.length > 5 ? (
          <section className="py-8" id="all-challenges">
            <h2 className="text-2xl font-bold">All challenges</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {challenges.map((challenge, index) => (
                <ChallengeCard
                  account={accountsByChallengeId.get(challenge.id)}
                  challenge={challenge}
                  key={challenge.id}
                  rank={index + 1}
                />
              ))}
            </div>
          </section>
        ) : null}

        <section className="py-8">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-2xl font-bold">Achievements</h2>
            <p className="text-xs font-semibold text-[#579EBF]">
              Challenge milestones
            </p>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {achievements.map((achievement) => {
              const unlockedAt = unlockedAchievements.get(achievement.id);

              return (
                <article
                  className={`flex aspect-square flex-col justify-between rounded-[16px] border border-white/10 bg-white/[0.05] p-5 ${
                    unlockedAt ? "" : "opacity-60"
                  }`}
                  key={achievement.id}
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#579EBF] text-sm font-black text-black">
                    {achievement.icon || "SZ"}
                  </span>
                  <span>
                    <span className="block text-2xl font-black leading-tight">
                      {achievement.name || "Achievement"}
                    </span>
                    <span className="mt-3 line-clamp-3 block text-sm font-semibold leading-6 text-zinc-400">
                      {achievement.description ||
                        "Complete more challenge activity to unlock this."}
                    </span>
                  </span>
                  <span className="text-xs font-black uppercase tracking-[0.16em] text-emerald-300">
                    {unlockedAt
                      ? `Unlocked ${new Date(unlockedAt).toLocaleDateString()}`
                      : "Locked"}
                  </span>
                </article>
              );
            })}
            {!achievements.length ? (
              <p className="py-8 text-sm font-semibold text-zinc-500">
                Run the MVP Supabase SQL script to seed achievements.
              </p>
            ) : null}
          </div>
        </section>
      </section>

      <aside className="space-y-6">
        <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
          <h2 className="text-lg font-bold">
            {featuredChallenge?.title || "Challenge"} leaderboard
          </h2>
          <div className="mt-4 space-y-4">
            {featuredLeaders.length ? (
              featuredLeaders.slice(0, 6).map((entry) => (
                <LeaderboardRow entry={entry} key={entry.userId} />
              ))
            ) : (
              <p className="text-sm font-semibold text-zinc-500">
                This challenge leaderboard wakes up after traders join.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.05] p-5">
          <h2 className="text-lg font-bold">Challenge restrictions</h2>
          <p className="mt-3 text-sm font-semibold leading-6 text-zinc-400">
            Every challenge uses its own cash, holdings, and trade log. When you
            enter challenge mode from a challenge page, the normal trading UI
            executes against that restricted bankroll.
          </p>
        </section>
      </aside>
    </div>
  );
}

function ChallengeCard({
  account,
  challenge,
  featured = false,
  rank,
}: {
  account?: ChallengeAccount;
  challenge: ChallengeDefinition;
  featured?: boolean;
  rank: number;
}) {
  const stats = getChallengeStats(challenge, account);

  return (
    <Link
      className={`group relative flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-[16px] bg-[#111a2d] p-5 transition hover:-translate-y-0.5 hover:bg-[#152039] ${
        featured ? "md:aspect-[16/6] md:p-7" : ""
      }`}
      href={challenge.slug ? `/challenges/${challenge.slug}` : "/challenges"}
    >
      {featured ? (
        <span className="pointer-events-none absolute right-7 top-7 hidden h-28 w-48 overflow-hidden rounded-[18px] bg-black/20 p-4 md:block">
          <span className="block h-2 w-28 rounded-full bg-emerald-300" />
          <span className="mt-5 block h-2 w-40 rounded-full bg-white/25" />
          <span className="mt-3 block h-2 w-24 rounded-full bg-white/15" />
          <span className="absolute bottom-4 left-4 right-4 h-10 rounded-[12px] bg-[#579EBF]/35" />
        </span>
      ) : null}
      <span className="flex items-start justify-between gap-3">
        <span className="rounded-full bg-emerald-300 px-3 py-1.5 text-xs font-black text-black">
          #{rank}
        </span>
        <span
          className={`text-sm font-black ${
            stats.gainLoss >= 0 ? "text-emerald-300" : "text-red-300"
          }`}
        >
          {account ? formatPercent(stats.returnPercent) : formatCurrency(stats.startingCash, 0)}
        </span>
      </span>
      <span className={featured ? "relative max-w-2xl" : ""}>
        <span
          className={`block font-black leading-tight ${
            featured ? "text-4xl sm:text-5xl md:max-w-[70%]" : "text-2xl"
          }`}
        >
          {challenge.title}
        </span>
        <span
          className={`mt-2 block font-semibold text-zinc-400 ${
            featured ? "max-w-2xl text-base leading-7" : "line-clamp-2 text-sm leading-6"
          }`}
        >
          {challenge.subtitle || challenge.description}
        </span>
      </span>
      <span
        className={`grid gap-3 border-t border-white/10 pt-4 ${
          featured ? "grid-cols-3" : "grid-cols-2"
        }`}
      >
        <span>
          <span className="block text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
            Bankroll
          </span>
          <span className="mt-1 block text-sm font-black">
            {formatCurrency(stats.startingCash, 0)}
          </span>
        </span>
        <span>
          <span className="block text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
            You
          </span>
          <span className="mt-1 block text-sm font-black">
            {account ? formatCurrency(stats.totalValue) : "Join"}
          </span>
        </span>
        {featured ? (
          <span>
            <span className="block text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
              Status
            </span>
            <span className="mt-1 block text-sm font-black text-emerald-300">
              Open
            </span>
          </span>
        ) : null}
      </span>
    </Link>
  );
}

function LeaderboardRow({ entry }: { entry: ChallengeLeaderboardEntry }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="truncate text-sm font-black">
          #{entry.rank} {entry.displayName}
        </p>
        <p
          className={`mt-1 text-xs font-bold ${
            entry.gainLoss >= 0 ? "text-emerald-300" : "text-red-300"
          }`}
        >
          {formatCurrency(entry.gainLoss)} {formatPercent(entry.gainLossPercent)}
        </p>
      </div>
      <p className="shrink-0 text-sm font-black">
        {formatCurrency(entry.totalEquity)}
      </p>
    </div>
  );
}
