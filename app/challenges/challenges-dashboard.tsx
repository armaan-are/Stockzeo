import ChallengeRulesPanel from "./challenge-rules-panel";
import type {
  ChallengeAccount,
  ChallengeDefinition,
  ChallengeLeaderboardEntry,
} from "@/lib/challenges/types";
import type { CampusStatus } from "@/lib/campus/account";
import earningsSprintImage from "@/images/challenges/earnings-sprint.png";
import greenWeekImage from "@/images/challenges/green-week.png";
import megaCapClimbImage from "@/images/challenges/mega-cap-climb.png";
import smallStackLadderImage from "@/images/challenges/small-stack-ladder.png";
import Image, { type StaticImageData } from "next/image";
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

const challengeVisuals: Record<string, StaticImageData> = {
  "earnings-sprint": earningsSprintImage,
  "green-week": greenWeekImage,
  "mega-cap-climb": megaCapClimbImage,
  "small-stack-ladder": smallStackLadderImage,
};

const visualChallengeOrder = [
  "earnings-sprint",
  "mega-cap-climb",
  "green-week",
  "small-stack-ladder",
];

const challengeCardSummaries: Record<string, string> = {
  "earnings-sprint": "Trade a $250 bankroll around big earnings moves.",
  "green-week": "Use $150 to finish the week in the green.",
  "hundred-dollar-heat": "Start with $100 and make every trade count.",
  "mega-cap-climb": "Use $500 to climb with the market leaders.",
  "small-stack-ladder": "Turn $50 into the next step up.",
};

const achievementAccents = [
  "bg-emerald-400 text-white",
  "bg-violet-400 text-white",
  "bg-sky-400 text-white",
  "bg-amber-300 text-[#28200b]",
  "bg-rose-400 text-white",
];

function formatCurrency(value: number, digits = 0) {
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
    returnPercent: startingCash > 0 ? (gainLoss / startingCash) * 100 : 0,
    startingCash,
  };
}

function getEndLabel(endsAt: string | null) {
  if (!endsAt) {
    return "No deadline";
  }

  const remainingMs = new Date(endsAt).getTime() - Date.now();

  if (remainingMs <= 0) {
    return "Ended";
  }

  const days = Math.ceil(remainingMs / (1000 * 60 * 60 * 24));
  return `${days}d left`;
}

export default function ChallengesDashboard({
  accountsByChallengeId,
  achievements,
  campusStatus,
  challenges,
  leaderboardsByChallengeId,
  userAchievements,
}: {
  accountsByChallengeId: Map<number, ChallengeAccount>;
  achievements: Achievement[];
  campusStatus: CampusStatus | null;
  challenges: ChallengeDefinition[];
  leaderboardsByChallengeId: Map<number, ChallengeLeaderboardEntry[]>;
  userAchievements: UserAchievement[];
}) {
  const challengeBySlug = new Map(
    challenges
      .filter((challenge) => challenge.slug)
      .map((challenge) => [challenge.slug as string, challenge])
  );
  const goals = challenges.filter((challenge) => challenge.kind === "goal");
  const globalCompetitions = challenges.filter(
    (challenge) => challenge.kind === "competition" && challenge.scope === "global"
  );
  const campusCompetitions = challenges.filter(
    (challenge) => challenge.kind === "competition" && challenge.scope === "campus"
  );
  const rankedVisualChallenges = visualChallengeOrder
    .map((slug) => challengeBySlug.get(slug))
    .filter(
      (challenge): challenge is ChallengeDefinition =>
        Boolean(challenge && challenge.kind === "goal")
    );
  const topChallenges = [
    ...rankedVisualChallenges,
    ...goals.filter(
      (challenge) =>
        !rankedVisualChallenges.some((shown) => shown.id === challenge.id)
    ),
  ].slice(0, 4);
  const joinedChallenges = challenges.filter((challenge) =>
    accountsByChallengeId.has(challenge.id)
  );
  const unlockedAchievements = new Map(
    userAchievements
      .filter((achievement) => achievement.achievement_id !== null)
      .map((achievement) => [
        achievement.achievement_id as number,
        achievement.achieved_at,
      ])
  );

  return (
    <div className="mt-8 grid gap-10 pb-8 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-10">
        <section id="top-challenges">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">Featured goals</h2>
              <p className="mt-2 text-sm font-semibold text-zinc-500">
                Complete focused paper-trading missions and earn badges.
              </p>
            </div>
            <span className="text-xs font-black uppercase tracking-[0.16em] text-emerald-300">
              {goals.length} goals
            </span>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {topChallenges.map((challenge, index) => (
              <TopChallengeCard
                account={accountsByChallengeId.get(challenge.id)}
                challenge={challenge}
                key={challenge.id}
                leaderboardsByChallengeId={leaderboardsByChallengeId}
                rank={index + 1}
              />
            ))}
            {!topChallenges.length ? (
              <p className="py-6 text-sm font-semibold text-zinc-500">
                Run the challenge seed SQL to publish the first challenges.
              </p>
            ) : null}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-bold">In progress</h2>
            <Link
              className="rounded-lg border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              href="#top-challenges"
            >
              Find another challenge -&gt;
            </Link>
          </div>
          <div className="mt-4 space-y-1">
            {joinedChallenges.length ? (
              joinedChallenges.map((challenge) => (
                <ActiveChallengeRow
                  account={accountsByChallengeId.get(challenge.id) as ChallengeAccount}
                  challenge={challenge}
                  key={challenge.id}
                  leaderboard={leaderboardsByChallengeId.get(challenge.id) ?? []}
                />
              ))
            ) : (
              <p className="py-6 text-sm font-semibold text-zinc-400">
                Join a challenge above to track your return and rank here.
              </p>
            )}
          </div>
        </section>

        <section>
          <div>
            <h2 className="text-xl font-bold">Live global competitions</h2>
            <p className="mt-2 text-sm font-semibold text-zinc-500">
              Realized sales set the rank. Positions cash out automatically at round close.
            </p>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {globalCompetitions.map((challenge) => (
              <TopChallengeCard
                account={accountsByChallengeId.get(challenge.id)}
                challenge={challenge}
                key={challenge.id}
                leaderboardsByChallengeId={leaderboardsByChallengeId}
                rank={leaderboardsByChallengeId.get(challenge.id)?.find(
                  (entry) => entry.isCurrentUser
                )?.rank ?? 0}
              />
            ))}
          </div>
        </section>

        <section>
          <div className="rounded-2xl border border-white/[0.08] bg-[#101a2c] p-5">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-[#8fc8dd]">
              Campus arena
            </p>
            {campusStatus?.campus ? (
              <>
                <h2 className="mt-3 text-2xl font-bold">{campusStatus.campus.name}</h2>
                <p className="mt-2 text-sm font-semibold text-zinc-400">
                  Private live rankings for verified members of {campusStatus.campus.domain}.
                </p>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {campusCompetitions.map((challenge) => (
                    <TopChallengeCard
                      account={accountsByChallengeId.get(challenge.id)}
                      challenge={challenge}
                      key={challenge.id}
                      leaderboardsByChallengeId={leaderboardsByChallengeId}
                      rank={0}
                    />
                  ))}
                </div>
              </>
            ) : (
              <>
                <h2 className="mt-3 text-2xl font-bold">Compete with your campus</h2>
                <p className="mt-2 text-sm font-semibold leading-6 text-zinc-400">
                  Verify a .edu email in Settings to unlock private university rounds.
                </p>
                <Link
                  className="mt-5 inline-block rounded-full bg-emerald-300 px-5 py-3 text-sm font-black text-black transition hover:bg-emerald-200"
                  href="/settings"
                >
                  Verify campus
                </Link>
              </>
            )}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-bold">Achievements</h2>
            <Link
              className="rounded-lg border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              href="/achievements"
            >
              View all achievements -&gt;
            </Link>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {achievements.slice(0, 5).map((achievement, index) => {
              const unlockedAt = unlockedAchievements.get(achievement.id);

              return (
                <article
                  className="min-h-44 rounded-xl border border-white/[0.07] bg-[#101a2c] p-4"
                  key={achievement.id}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`grid h-9 w-9 place-items-center rounded-lg text-xs font-black ${
                        achievementAccents[index % achievementAccents.length]
                      }`}
                    >
                      {achievement.icon || "SZ"}
                    </span>
                    {unlockedAt ? (
                      <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-300 text-[11px] font-black text-[#06251a]">
                        {"\u2713"}
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-5 text-sm font-bold text-white">
                    {achievement.name || "Achievement"}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-xs font-medium leading-5 text-zinc-400">
                    {achievement.description || "Complete more challenge activity to unlock this."}
                  </p>
                  <p
                    className={`mt-4 text-[11px] font-semibold ${
                      unlockedAt ? "text-emerald-300" : "text-zinc-500"
                    }`}
                  >
                    {unlockedAt
                      ? `Unlocked ${new Date(unlockedAt).toLocaleDateString()}`
                      : "Locked"}
                  </p>
                </article>
              );
            })}
            {!achievements.length ? (
              <p className="py-6 text-sm font-semibold text-zinc-500">
                Run the MVP SQL seed to publish achievements.
              </p>
            ) : null}
          </div>
        </section>
      </div>

      <aside className="self-start rounded-2xl bg-[#191D2D] p-5 xl:sticky xl:top-6">
        <ChallengeRulesPanel />
      </aside>
    </div>
  );
}

function TopChallengeCard({
  account,
  challenge,
  leaderboardsByChallengeId,
  rank,
}: {
  account?: ChallengeAccount;
  challenge: ChallengeDefinition;
  leaderboardsByChallengeId: Map<number, ChallengeLeaderboardEntry[]>;
  rank: number;
}) {
  const stats = getChallengeStats(challenge, account);
  const visual = challenge.slug ? challengeVisuals[challenge.slug] : undefined;
  const summary = challenge.slug ? challengeCardSummaries[challenge.slug] : undefined;
  const players = leaderboardsByChallengeId.get(challenge.id)?.length ?? 0;

  return (
    <article className="flex min-h-[340px] flex-col rounded-xl border border-white/[0.07] bg-[#101a2c] p-4 transition hover:border-white/[0.14]">
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-[#8fc8dd] px-2.5 py-1 text-[10px] font-black text-[#071625]">
          {challenge.kind === "competition"
            ? challenge.cadence === "daily" ? "DAILY" : "MONTHLY"
            : `#${rank || "GOAL"}`}
        </span>
        <span className="text-xs font-bold text-emerald-300">
          {account ? formatPercent(stats.returnPercent) : "Open"}
        </span>
      </div>
      {visual ? (
        <Image
          alt=""
          className="mx-auto my-3 h-24 w-24 rounded-lg object-cover"
          height={96}
          src={visual}
          width={96}
        />
      ) : (
        <span className="mx-auto my-3 grid h-24 w-24 place-items-center rounded-lg bg-white/[0.04] text-3xl text-emerald-300">
          {"\u2197"}
        </span>
      )}
      <h3 className="text-lg font-bold text-white">{challenge.title || "Challenge"}</h3>
      <p className="mt-2 line-clamp-2 text-xs font-medium leading-5 text-zinc-400">
        {summary || challenge.subtitle || challenge.description || "Grow your challenge bankroll."}
      </p>
      <div className="mt-auto grid grid-cols-2 gap-2 pt-4 text-xs">
        <span>
          <span className="block text-zinc-500">Bankroll</span>
          <span className="mt-1 block font-bold text-zinc-100">
            {formatCurrency(stats.startingCash)}
          </span>
        </span>
        <span>
          <span className="block text-zinc-500">
            {challenge.kind === "competition" ? "Ranked" : "Players"}
          </span>
          <span className="mt-1 block font-bold text-zinc-100">
            {players || "New"}
          </span>
        </span>
      </div>
      <Link
        className="mt-4 block rounded-lg border border-emerald-300/25 px-3 py-2 text-center text-xs font-semibold text-emerald-300 transition hover:bg-emerald-300/10"
        href={challenge.slug ? `/challenges/${challenge.slug}` : "/challenges"}
      >
        {account ? "Open challenge" : "Join challenge"}
      </Link>
    </article>
  );
}

function ActiveChallengeRow({
  account,
  challenge,
  leaderboard,
}: {
  account: ChallengeAccount;
  challenge: ChallengeDefinition;
  leaderboard: ChallengeLeaderboardEntry[];
}) {
  const stats = getChallengeStats(challenge, account);
  const visual = challenge.slug ? challengeVisuals[challenge.slug] : undefined;
  const rank = leaderboard.find((entry) => entry.isCurrentUser)?.rank;

  return (
    <Link
      className="grid gap-4 rounded-lg px-1 py-4 transition hover:bg-white/[0.03] sm:px-3 md:grid-cols-[minmax(180px,1.4fr)_110px_90px_100px_94px_28px] md:items-center"
      href={challenge.slug ? `/challenges/${challenge.slug}` : "/challenges"}
    >
      <span className="flex items-center gap-3">
        {visual ? (
          <Image alt="" className="h-11 w-11 rounded-full object-cover" height={44} src={visual} width={44} />
        ) : (
          <span className="grid h-11 w-11 place-items-center rounded-full bg-white/[0.06] text-emerald-300">
            {"\u2197"}
          </span>
        )}
        <span>
          <span className="block text-sm font-bold">{challenge.title || "Challenge"}</span>
          <span className="mt-1 block text-xs font-medium text-zinc-500">
            {formatCurrency(stats.startingCash)} bankroll
          </span>
        </span>
      </span>
      <span className={`text-sm font-bold ${stats.returnPercent >= 0 ? "text-emerald-300" : "text-red-300"}`}>
        {formatPercent(stats.returnPercent)}
      </span>
      <span className="text-sm font-bold text-white">
        {rank ? `#${rank}` : "--"}
        <span className="block text-[10px] font-medium text-zinc-500">
          of {leaderboard.length || "--"}
        </span>
      </span>
      <span className="text-sm font-medium text-zinc-300">{getEndLabel(challenge.ends_at)}</span>
      <span className="w-fit rounded-full bg-emerald-300/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
        Active
      </span>
      <span className="hidden text-right text-lg text-zinc-500 md:block">{"\u203a"}</span>
    </Link>
  );
}
