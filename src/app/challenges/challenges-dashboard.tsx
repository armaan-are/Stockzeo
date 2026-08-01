import { ChallengeIcon, getAchievementIconKey } from "@/components/challenge-icon";
import type {
  ChallengeAccount,
  ChallengeDefinition,
  ChallengeLeaderboardEntry,
} from "@/lib/challenges/types";
import type { CampusStatus } from "@/lib/campus/account";
import Link from "next/link";
import type { ReactNode } from "react";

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

type ChallengeCategory = {
  id: number;
  slug: NonNullable<ChallengeDefinition["category"]>;
  sort_order: number;
  subtitle: string;
  title: string;
};

type ChallengeCategoryAssignment = {
  category_id: number;
  challenge_id: number;
  sort_order: number;
};

const railClass =
  "overflow-x-auto pb-3 [scrollbar-color:rgba(148,163,184,0.4)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-400/40";

function formatCurrency(value: number, digits = 0) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: digits,
    style: "currency",
  }).format(value);
}

function getStats(challenge: ChallengeDefinition, account?: ChallengeAccount) {
  const bankroll = Number(challenge.starting_cash ?? 100);
  const equity = Number(account?.total_value ?? bankroll);
  const realized = Number(account?.realized_gain_loss ?? 0);
  const target = Number(
    challenge.objective_amount ?? (challenge.rules?.minProfit as number | undefined) ?? 0
  );
  const progress =
    target > 0 ? Math.min(100, Math.max(0, (realized / target) * 100)) : account ? 0 : 0;
  return { bankroll, equity, progress, realized };
}

function statusFor(challenge: ChallengeDefinition, account: ChallengeAccount | undefined, complete: boolean) {
  if (complete) return "Complete";
  if (account) return "Active";
  return challenge.scope === "campus" ? "Locked" : "Open";
}

function formatLabel(value?: string | null) {
  return value
    ? value
        .split("-")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ")
    : "Beginner";
}

export default function ChallengesDashboard({
  accountsByChallengeId,
  achievements,
  campusStatus,
  categories,
  categoryAssignments,
  challenges,
  leaderboardsByChallengeId,
  userAchievements,
}: {
  accountsByChallengeId: Map<number, ChallengeAccount>;
  achievements: Achievement[];
  campusStatus: CampusStatus | null;
  categories: ChallengeCategory[];
  categoryAssignments: ChallengeCategoryAssignment[];
  challenges: ChallengeDefinition[];
  leaderboardsByChallengeId: Map<number, ChallengeLeaderboardEntry[]>;
  userAchievements: UserAchievement[];
}) {
  const unlocked = new Map(
    userAchievements
      .filter((achievement) => achievement.achievement_id !== null)
      .map((achievement) => [achievement.achievement_id as number, achievement.achieved_at])
  );
  const completedSlugs = new Set(
    achievements
      .filter((achievement) => unlocked.has(achievement.id))
      .map((achievement) => achievement.slug)
      .filter((slug): slug is string => Boolean(slug))
  );
  const isComplete = (challenge: ChallengeDefinition) =>
    Boolean(challenge.achievement_slug && completedSlugs.has(challenge.achievement_slug));
  const ordered = [...challenges].sort(
    (left, right) => Number(left.sort_order ?? 100) - Number(right.sort_order ?? 100)
  );
  const visibleById = new Map(ordered.map((challenge) => [challenge.id, challenge]));
  const browseRows = categories.map((category) => ({
    ...category,
    challenges: categoryAssignments
      .filter((assignment) => assignment.category_id === category.id)
      .map((assignment) => visibleById.get(assignment.challenge_id))
      .filter((challenge): challenge is ChallengeDefinition => Boolean(challenge)),
  }));
  const featured = [
    ...ordered.filter((challenge) => challenge.featured),
    ...ordered.filter((challenge) => !challenge.featured),
  ].slice(0, 2);
  const active = ordered.filter((challenge) => accountsByChallengeId.has(challenge.id));
  const recentUnlocked = achievements
    .filter((achievement) => unlocked.has(achievement.id))
    .sort(
      (left, right) =>
        new Date(unlocked.get(right.id) ?? 0).getTime() -
        new Date(unlocked.get(left.id) ?? 0).getTime()
    );

  return (
    <div className="mt-8 grid gap-10 pb-20 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-9">
        <section>
          <h2 className="text-2xl font-bold">Featured challenges</h2>
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {featured.map((challenge) => (
              <FeaturedChallenge
                account={accountsByChallengeId.get(challenge.id)}
                challenge={challenge}
                key={challenge.id}
                leaderboard={leaderboardsByChallengeId.get(challenge.id) ?? []}
              />
            ))}
          </div>
        </section>

        {active.length ? (
          <section>
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">Active challenges</h2>
              <span className="text-xs text-zinc-500">{active.length} running</span>
            </div>
            <div className="mt-5 divide-y divide-white/[0.07]">
              {active.slice(0, 4).map((challenge) => (
                <ActiveRow
                  account={accountsByChallengeId.get(challenge.id) as ChallengeAccount}
                  challenge={challenge}
                  key={challenge.id}
                  leaderboard={leaderboardsByChallengeId.get(challenge.id) ?? []}
                />
              ))}
            </div>
          </section>
        ) : null}

        <section className="space-y-8">
          {browseRows.map((row) => {
            const rowChallenges = row.challenges;
            return (
              <div key={row.slug}>
                <div className="mb-4 flex items-baseline justify-between gap-3">
                  <h2 className="text-2xl font-bold">{row.title}</h2>
                  <span className="text-xs text-zinc-500">{rowChallenges.length} challenges</span>
                </div>
                <div className={`flex gap-3 ${railClass}`}>
                  {rowChallenges.map((challenge) => (
                    <ChallengeTile
                      account={accountsByChallengeId.get(challenge.id)}
                      challenge={challenge}
                      complete={isComplete(challenge)}
                      key={`${row.slug}-${challenge.id}`}
                    />
                  ))}
                  {!rowChallenges.length ? (
                    <p className="py-8 text-sm text-zinc-500">
                      {row.slug === "campus" && !campusStatus?.campus
                        ? "Verify a campus email to enter private arenas."
                        : "No challenges published in this category."}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </section>
      </div>

      <aside className="self-start divide-y divide-white/10 rounded-2xl bg-[#191D2D] p-5 [&>section]:py-6 [&>section:first-child]:pt-0 [&>section:last-child]:pb-0">
        <CampusVerify status={campusStatus} />
        <UtilityPanel title="Achievement progress">
          <div className="flex items-center gap-3">
            <ChallengeIcon className="h-9 w-9" icon="lightning" />
            <div>
              <p className="text-2xl font-semibold text-[#22c55e]">{recentUnlocked.length}</p>
              <p className="text-xs text-zinc-500">badges secured</p>
            </div>
          </div>
          <div className="mt-4 h-1.5 rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#22c55e]"
              style={{ width: `${Math.min(100, (recentUnlocked.length / Math.max(achievements.length, 1)) * 100)}%` }}
            />
          </div>
        </UtilityPanel>
        <UtilityPanel title="Recent badges">
          <div className="space-y-3">
            {(recentUnlocked.length ? recentUnlocked.slice(0, 3) : achievements.slice(0, 3)).map(
              (achievement) => (
                <div className="flex items-center gap-3" key={achievement.id}>
                  <ChallengeIcon
                    className="h-8 w-8"
                    icon={getAchievementIconKey(achievement.icon, achievement.slug)}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{achievement.name}</p>
                    <p className="text-[11px] text-zinc-500">
                      {unlocked.has(achievement.id) ? "Unlocked" : "In progress"}
                    </p>
                  </div>
                </div>
              )
            )}
          </div>
        </UtilityPanel>
        <UtilityPanel title="Mini leaderboard">
          {(leaderboardsByChallengeId.get(featured[0]?.id) ?? []).slice(0, 3).map((entry) => (
            <div className="flex justify-between py-1.5 text-xs" key={entry.rank}>
              <span className={entry.isCurrentUser ? "text-[#22c55e]" : "text-zinc-300"}>
                #{entry.rank} {entry.displayName}
              </span>
              <span className="text-zinc-500">{formatCurrency(entry.totalEquity)}</span>
            </div>
          ))}
        </UtilityPanel>
        <UtilityPanel title="Friend rank movement">
          <p className="text-xs leading-5 text-zinc-400">
            Enter an active arena to compare equity and rank movement with friends.
          </p>
        </UtilityPanel>
      </aside>
    </div>
  );
}

function FeaturedChallenge({
  account,
  challenge,
  leaderboard,
}: {
  account?: ChallengeAccount;
  challenge: ChallengeDefinition;
  leaderboard: ChallengeLeaderboardEntry[];
}) {
  const stats = getStats(challenge, account);
  return (
    <article className="flex min-h-[248px] flex-col rounded-2xl border border-white/10 bg-white/[0.025] p-5 transition hover:border-white/20 hover:bg-white/[0.04]">
      <ChallengeIcon className="h-12 w-12" subject={challenge} />
      <div className="mt-4 min-w-0">
        <h3 className="text-xl font-semibold tracking-tight">{challenge.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm font-medium leading-5 text-zinc-400">
          {challenge.description ?? challenge.subtitle}
        </p>
      </div>
      <div className="mt-auto pt-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-end gap-4">
          <Progress value={stats.progress} />
          <Data label="Bankroll" value={formatCurrency(stats.bankroll)} />
          <Data label="Players" value={`${leaderboard.length || 0}`} />
        </div>
        <Link
          className="mt-5 block rounded-lg bg-[#22c55e] px-3 py-2.5 text-center text-xs font-semibold text-[#0B1426] transition hover:brightness-110/90"
          href={`/challenges/${challenge.slug}`}
        >
          {account ? "Resume challenge" : "Enter challenge"}
        </Link>
      </div>
    </article>
  );
}

function ChallengeTile({
  account,
  challenge,
  complete,
}: {
  account?: ChallengeAccount;
  challenge: ChallengeDefinition;
  complete: boolean;
}) {
  const stats = getStats(challenge, account);
  const status = statusFor(challenge, account, complete);
  const progressLabel =
    account || complete ? `${Math.round(complete ? 100 : stats.progress)}%` : status;
  const categoryLabel = formatLabel(challenge.category);
  const difficultyLabel = formatLabel(challenge.difficulty ?? "rookie");
  return (
    <Link
      className="flex min-h-[190px] min-w-[240px] flex-col rounded-[14px] border border-white/10 bg-[#111A2B] p-4 transition hover:border-white/20 hover:bg-[#151F33]"
      href={`/challenges/${challenge.slug}`}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-[10px] bg-white/[0.06]">
          <ChallengeIcon className="h-11 w-11" subject={challenge} />
        </span>
        <span
          className={`text-sm font-black ${
            status === "Active" || status === "Complete"
              ? "text-[#22c55e]"
              : status === "Locked"
                ? "text-rose-300"
                : "text-zinc-400"
          }`}
        >
          {progressLabel}
        </span>
      </div>
      <div className="mt-auto pt-5">
        <p className="line-clamp-1 text-lg font-black tracking-tight">
          {challenge.title}
        </p>
        <p className="mt-2 line-clamp-1 text-sm font-black text-zinc-500">
          {challenge.subtitle}
        </p>
        <p className="mt-4 text-sm font-black text-zinc-200">
          {categoryLabel}
        </p>
        <div className="mt-2 flex items-end justify-between gap-3">
          <p className="text-lg font-black">{formatCurrency(stats.bankroll)}</p>
          <p className="pb-0.5 text-[10px] font-black uppercase tracking-[0.16em] text-zinc-500">
            {difficultyLabel}
          </p>
        </div>
      </div>
      <div className="mt-3 h-1 rounded-full bg-white/10">
        <div className="h-full rounded-full bg-[#22c55e]" style={{ width: `${complete ? 100 : stats.progress}%` }} />
      </div>
    </Link>
  );
}

function ActiveRow({
  account,
  challenge,
  leaderboard,
}: {
  account: ChallengeAccount;
  challenge: ChallengeDefinition;
  leaderboard: ChallengeLeaderboardEntry[];
}) {
  const stats = getStats(challenge, account);
  const rank = leaderboard.find((entry) => entry.isCurrentUser)?.rank;
  return (
    <Link
      className="grid gap-3 py-4 transition hover:bg-white/[0.02] sm:grid-cols-[minmax(180px,1fr)_120px_110px_72px] sm:items-center"
      href={`/challenges/${challenge.slug}`}
    >
      <span className="flex items-center gap-3 text-sm font-semibold">
        <ChallengeIcon subject={challenge} />
        {challenge.title}
      </span>
      <Progress value={stats.progress} />
      <span className="text-xs text-zinc-400">{formatCurrency(stats.equity, 2)} equity</span>
      <span className="text-xs font-semibold text-[#22c55e]">{rank ? `#${rank}` : "Active"}</span>
    </Link>
  );
}

function Progress({ value }: { value: number }) {
  return (
    <span>
      <span className="block text-xs font-semibold text-zinc-300">{Math.round(value)}%</span>
      <span className="mt-1 block h-1 w-full rounded-full bg-white/10">
        <span className="block h-full rounded-full bg-[#22c55e]" style={{ width: `${value}%` }} />
      </span>
    </span>
  );
}

function Data({ label, value }: { label: string; value: string }) {
  return (
    <span>
      <span className="block text-[10px] font-semibold text-zinc-500">{label}</span>
      <span className="mt-1 block text-xs font-semibold text-zinc-200">{value}</span>
    </span>
  );
}

function UtilityPanel({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section>
      <h2 className="mb-4 text-lg font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function CampusVerify({ status }: { status: CampusStatus | null }) {
  return (
    <section>
      <div className="flex items-center gap-3">
        <ChallengeIcon icon={status?.campus ? "graduation" : "campus"} />
        <div>
          <h2 className="text-lg font-bold">Campus verify</h2>
          <p className="text-xs text-zinc-500">
            {status?.campus?.name ?? "Unlock private boards"}
          </p>
        </div>
      </div>
      <Link
        className="mt-4 block rounded-lg border border-white/10 px-3 py-2 text-center text-xs text-zinc-300 hover:border-[#22c55e]/40 hover:text-[#22c55e]"
        href="/settings"
      >
        {status?.campus ? "Manage verification" : "Verify student email"}
      </Link>
    </section>
  );
}
