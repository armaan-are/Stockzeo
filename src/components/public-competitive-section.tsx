export type FeatureIcon = "chart" | "rank" | "shield" | "trade" | "wallet";

const competitiveFeatures: Array<{
  body: string;
  icon: FeatureIcon;
  title: string;
}> = [
  {
    body: "Start with virtual funding and build your first paper portfolio from scratch.",
    icon: "wallet",
    title: "Start with virtual cash",
  },
  {
    body: "Buy and sell stocks with simulated market orders using current market quotes.",
    icon: "trade",
    title: "Make simulated trades",
  },
  {
    body: "Join paper trading challenges and test your investing strategy against friends.",
    icon: "chart",
    title: "Compete with friends",
  },
  {
    body: "Follow leaderboard movement and compare challenge results over time.",
    icon: "rank",
    title: "Climb rankings",
  },
  {
    body: "No real money. No brokerage account. Beginner friendly.",
    icon: "shield",
    title: "Learn without risk",
  },
];

export function FeatureIconGraphic({
  className = "h-10 w-10",
  icon,
}: {
  className?: string;
  icon: FeatureIcon;
}) {
  if (icon === "wallet") {
    return (
      <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 28 28">
        <path
          d="M4.25 9.25h18.5v13.5H4.25zM4.25 10l13.5-5 3 4.25M18.25 15.25h4.5"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
        <circle cx="18" cy="15.25" fill="currentColor" r="1" />
      </svg>
    );
  }

  if (icon === "trade") {
    return (
      <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 28 28">
        <rect height="20" rx="3" stroke="currentColor" strokeWidth="1.7" width="21" x="3.5" y="4" />
        <path
          d="M7 18l4.25-5 3.5 3.25L21 9.5M17.25 9.5H21v3.75"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
      </svg>
    );
  }

  if (icon === "chart") {
    return (
      <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 28 28">
        <path
          d="M8 6h12v4.25c0 4.6-2.1 7.1-6 8.25-3.9-1.15-6-3.65-6-8.25V6zM14 18.5v4.25M10.25 23h7.5M8 9H4.5c0 4.25 1.75 6 5 6M20 9h3.5c0 4.25-1.75 6-5 6"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
      </svg>
    );
  }

  if (icon === "rank") {
    return (
      <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 28 28">
        <path
          d="M5 22.5V16h4v6.5M12 22.5V10h4v12.5M19 22.5V5h4v17.5"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.8"
        />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 28 28">
      <path
        d="M14 4l8 3.25v5.5c0 5-3.15 8.55-8 11.25-4.85-2.7-8-6.25-8-11.25v-5.5L14 4z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <path
        d="M14 9.25l1.2 2.45 2.7.4-1.95 1.9.46 2.69L14 15.42l-2.41 1.27.46-2.69-1.95-1.9 2.7-.4L14 9.25z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.25"
      />
    </svg>
  );
}

export default function PublicCompetitiveSection() {
  return (
    <section className="border-b border-white/10 pb-12 sm:pb-14">
      <div className="grid gap-x-10 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
        <div>
          <h2 className="text-4xl font-extrabold leading-[1.08] tracking-normal text-white sm:text-5xl">
            Stock market practice has{" "}
            <span className="text-[#22c55e] underline decoration-[#22c55e] decoration-4 underline-offset-8">
              never been easier.
            </span>
          </h2>
          <p className="mt-7 max-w-sm text-lg font-semibold leading-8 text-white/62">
            Practice with virtual money, market data, and competitions built to
            make beginner investing lessons more engaging.
          </p>
        </div>

        {competitiveFeatures.map((feature) => (
          <article className="border-l-2 border-white/12 pl-6 sm:pl-8" key={feature.title}>
            <div className="text-[#22c55e]">
              <FeatureIconGraphic icon={feature.icon} />
            </div>
            <h3 className="mt-5 text-2xl font-extrabold leading-tight text-white">
              {feature.title}
            </h3>
            <p className="mt-3 max-w-sm text-base font-semibold leading-7 text-white/62">
              {feature.body}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
