import Link from "next/link";

type StatIcon = "fire" | "league" | "trade" | "traders";
type FeedIcon = "calendar" | "rank" | "traders" | "trophy";

const competitionStats: Array<{
  detail: string;
  icon: StatIcon;
  label: string;
  value: string;
}> = [
  {
    detail: "Students online right now",
    icon: "traders",
    label: "Active traders",
    value: "1,248",
  },
  {
    detail: "Simulated trades placed this week",
    icon: "trade",
    label: "Weekly trades",
    value: "8,920",
  },
  {
    detail: "Active leagues across campuses",
    icon: "league",
    label: "Club leagues",
    value: "34",
  },
  {
    detail: "Keep your streak and climb higher",
    icon: "fire",
    label: "Longest streak",
    value: "19 days",
  },
];

const communityPosts: Array<{
  avatars: string[];
  icon: FeedIcon;
  metric: string;
  text: string;
  type: "comment" | "heart" | "people";
}> = [
  {
    avatars: ["AR", "MC", "JL"],
    icon: "trophy",
    metric: "216",
    text: "Armaan beat 92% of traders this month.",
    type: "heart",
  },
  {
    avatars: ["CJ", "AL", "SP"],
    icon: "traders",
    metric: "86",
    text: "Computer Science Club challenge has 86 members.",
    type: "people",
  },
  {
    avatars: ["FT", "MN", "HK"],
    icon: "calendar",
    metric: "4",
    text: "Finance League Season 2 starts Monday.",
    type: "comment",
  },
  {
    avatars: ["MC", "SP", "AL"],
    icon: "rank",
    metric: "124",
    text: "Maya moved into first place after a clean earnings trade.",
    type: "heart",
  },
];

function StatIconGraphic({ icon }: { icon: StatIcon }) {
  if (icon === "traders") {
    return (
      <svg aria-hidden="true" className="h-8 w-8" fill="none" viewBox="0 0 32 32">
        <path
          d="M11.5 15.25a4.25 4.25 0 1 0 0-8.5 4.25 4.25 0 0 0 0 8.5ZM20.75 14a3.5 3.5 0 1 0 0-7M4.75 25v-3c0-3.15 3-5.25 6.75-5.25s6.75 2.1 6.75 5.25v3M20.25 17.25c3.25.15 5.5 2.1 5.5 4.75v3"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  }

  if (icon === "trade") {
    return (
      <svg aria-hidden="true" className="h-8 w-8" fill="none" viewBox="0 0 32 32">
        <path
          d="M7 18.5 18.5 7M18.5 7H11M18.5 7v7.5M25 13.5 13.5 25M13.5 25H21M13.5 25v-7.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.2"
        />
      </svg>
    );
  }

  if (icon === "league") {
    return (
      <svg aria-hidden="true" className="h-8 w-8" fill="none" viewBox="0 0 32 32">
        <path
          d="M10 7h12v7.5c0 5-2.1 7.8-6 9-3.9-1.2-6-4-6-9V7ZM10 10H5.5c0 5 1.75 7.25 5.25 7.25M22 10h4.5c0 5-1.75 7.25-5.25 7.25M16 23.5V27M12.5 27h7"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" className="h-8 w-8" fill="none" viewBox="0 0 32 32">
      <path
        d="M16.2 27.5c5.25-.8 8.1-4.55 8.1-9.05 0-3.45-1.9-6.45-4.2-8.9-.2 2.3-1.3 4.15-2.9 5.25.35-4.85-2.45-8-5.65-10.3.3 4.7-3.85 6.55-3.85 12.6 0 5.25 3.05 9.2 8.5 10.4Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M16 26c-2.25-.8-3.4-2.45-3.4-4.4 0-1.85 1.25-3.45 2.5-4.65.1 1.5.65 2.4 1.55 3.15.2-1.55 1-2.55 2.1-3.35 1 1.35 1.35 2.55 1.35 4.05 0 2.25-1.45 4.25-4.1 5.2Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function FeedIconGraphic({ icon }: { icon: FeedIcon }) {
  if (icon === "calendar") {
    return (
      <svg aria-hidden="true" className="h-7 w-7" fill="none" viewBox="0 0 28 28">
        <path d="M5 8.5h18v14H5zM5 12h18M9 5.5v6M19 5.5v6" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }

  if (icon === "rank") {
    return (
      <svg aria-hidden="true" className="h-7 w-7" fill="none" viewBox="0 0 28 28">
        <path d="M5 21 13 13l4 4 7-10M18 7h6v6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
      </svg>
    );
  }

  if (icon === "traders") {
    return (
      <svg aria-hidden="true" className="h-7 w-7" fill="none" viewBox="0 0 28 28">
        <path d="M10 13a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM18 12a3 3 0 1 0 0-6M4 22v-2.25c0-3 2.65-5 6-5s6 2 6 5V22M18 15c2.8.25 4.75 2 4.75 4.5V22" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" className="h-7 w-7" fill="none" viewBox="0 0 28 28">
      <path d="M9 6h10v6c0 4.5-1.8 6.5-5 7.5-3.2-1-5-3-5-7.5V6ZM9 9H5c0 4 1.6 5.5 4.75 5.5M19 9h4c0 4-1.6 5.5-4.75 5.5M14 19.5V23M11 23h6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
    </svg>
  );
}

function ReactionIcon({ type }: { type: "comment" | "heart" | "people" }) {
  if (type === "heart") {
    return (
      <svg aria-hidden="true" className="h-4 w-4 text-[#20a877]" fill="currentColor" viewBox="0 0 16 16">
        <path d="M8 13.25 2.7 8.2C-.7 4.85 4 1.05 6.55 3.55L8 5l1.45-1.45C12 1.05 16.7 4.85 13.3 8.2L8 13.25Z" />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 16 16">
      {type === "comment" ? (
        <path d="M2.5 3.25h11v7.25h-6l-3 2.25V10.5h-2z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.3" />
      ) : (
        <path d="M5.5 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM10.75 6.5a1.7 1.7 0 1 0 0-3.4M2.25 12v-1.15c0-1.85 1.45-3.1 3.25-3.1s3.25 1.25 3.25 3.1V12M10 8c1.6.12 2.75 1.2 2.75 2.7V12" stroke="currentColor" strokeLinecap="round" strokeWidth="1.25" />
      )}
    </svg>
  );
}

function WinningStreakGraphic() {
  return (
    <svg aria-hidden="true" className="h-auto w-full" fill="none" viewBox="0 0 330 126">
      <ellipse cx="168" cy="102" fill="#d5e3cf" rx="131" ry="14" />
      <path d="M212 64 270 80l-49 27-58-17 49-26Z" fill="#20c997" stroke="#12895f" strokeWidth="3" />
      <path d="m212 57 58 16-49 27-58-17 49-26Z" fill="#68dba9" stroke="#12895f" strokeWidth="3" />
      <path d="m212 50 58 16-49 27-58-17 49-26Z" fill="#c4f3dc" stroke="#12895f" strokeWidth="3" />
      <path d="M214 58c12 4 20 4 28 1 5 7 10 10 17 11l-38 20c-7-4-14-5-23-3-5-6-10-9-17-10l33-19Z" fill="#5ccc98" />
      <circle cx="221" cy="72" fill="#d9f8e7" r="7" />
      <path d="M48 84c-8-16-6-32 2-43 7-9 18-13 28-10l29 8c12 3 20 13 23 27l4 20c2 9-5 17-14 17-5 0-10-3-13-8L96 79H77L65 95c-4 6-12 8-18 4-5-3-6-9-3-15l4-7Z" fill="#145b48" stroke="#0c4033" strokeWidth="3" />
      <path d="M52 52h18M61 43v18" stroke="#d8f7e6" strokeLinecap="round" strokeWidth="4" />
      <circle cx="106" cy="53" fill="#20c997" r="4" />
      <circle cx="117" cy="63" fill="#d8f7e6" r="4" />
      <circle cx="82" cy="65" fill="#123e34" r="9" />
      <circle cx="82" cy="65" fill="#d8f7e6" r="4" />
      <path d="M291 45v10M286 50h10M151 33v9M147 37h8M276 96v12M270 102h12" stroke="#20a877" strokeLinecap="round" strokeWidth="2.5" />
    </svg>
  );
}

export default function PublicCommunityShowcase() {
  return (
    <section className="border-b border-[#d9ddcf] py-16 sm:py-20">
      <div className="grid gap-10 lg:grid-cols-[290px_1fr] lg:items-start">
        <div>
          <h2 className="text-4xl font-extrabold leading-tight tracking-normal text-[#111913]">
            Campus competitions make it better.
          </h2>
          <p className="mt-5 text-base font-semibold leading-7 text-[#59625a]">
            Create or join public and private challenges with friends, clubs,
            classes, and universities.
          </p>
          <Link
            className="mt-7 inline-flex items-center gap-3 rounded-md bg-[#20a877] px-5 py-3.5 text-sm font-extrabold text-white transition hover:bg-[#168c62]"
            href="/login?next=%2Fchallenges"
          >
            Explore challenges
            <span aria-hidden="true">-&gt;</span>
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {competitionStats.map((stat) => (
            <article className="rounded-lg border border-[#e1dfd6] bg-white/60 p-5" key={stat.label}>
              <div className="text-[#20a877]">
                <StatIconGraphic icon={stat.icon} />
              </div>
              <p className="mt-5 text-3xl font-extrabold text-[#111913]">{stat.value}</p>
              <p className="mt-1 text-base font-extrabold text-[#111913]">{stat.label}</p>
              <p className="mt-3 text-sm font-semibold leading-6 text-[#59625a]">{stat.detail}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="mt-14 grid gap-10 lg:grid-cols-[290px_1fr] lg:items-start">
        <div>
          <h2 className="text-4xl font-extrabold leading-tight tracking-normal text-[#111913]">
            The market is more fun with friends.
          </h2>
          <p className="mt-5 text-base font-semibold leading-7 text-[#59625a]">
            Reactions, comments, and rank changes turn every trade into a
            shared experience.
          </p>
          <Link className="mt-7 inline-flex items-center gap-3 text-sm font-extrabold text-[#14835c]" href="/login?next=%2Ffriends">
            See full activity feed
            <span aria-hidden="true">-&gt;</span>
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {communityPosts.map((post) => (
            <article className="flex min-h-[170px] flex-col rounded-lg border border-[#e1dfd6] bg-white/60 p-4" key={post.text}>
              <div className="flex items-start gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#e5f2de] text-[#20a877]">
                  <FeedIconGraphic icon={post.icon} />
                </span>
                <p className="text-sm font-extrabold leading-6 text-[#111913]">{post.text}</p>
              </div>
              <div className="mt-auto flex items-center justify-between pt-6">
                <span className="flex -space-x-2">
                  {post.avatars.map((avatar) => (
                    <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-[#101b2d] text-[9px] font-extrabold text-white" key={avatar}>
                      {avatar}
                    </span>
                  ))}
                </span>
                <span className="inline-flex items-center gap-1 text-sm font-bold text-[#59625a]">
                  {post.metric}
                  <ReactionIcon type={post.type} />
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="mt-14 grid items-center gap-8 rounded-lg border border-[#cbe1c8] bg-[#eef6e8] px-6 py-7 md:grid-cols-[1.15fr_auto_0.9fr] lg:px-12">
        <div>
          <h2 className="text-3xl font-extrabold leading-tight text-[#111913]">
            Ready to start your winning streak?
          </h2>
          <p className="mt-3 max-w-md text-base font-semibold leading-7 text-[#59625a]">
            Join with virtual cash and start competing with your campus. No
            risk. All reward.
          </p>
        </div>
        <div className="text-center">
          <Link className="inline-flex items-center gap-3 rounded-md bg-[#20a877] px-10 py-4 text-sm font-extrabold text-white transition hover:bg-[#168c62]" href="/?mode=signup">
            Start trading now
            <span aria-hidden="true">-&gt;</span>
          </Link>
          <p className="mt-4 text-xs font-bold text-[#59625a]">
            1,248+ students already trading
          </p>
        </div>
        <WinningStreakGraphic />
      </div>
    </section>
  );
}
