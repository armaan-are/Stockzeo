import Image from "next/image";

export type ChallengeIconKey =
  | "bull"
  | "campus"
  | "coin-stack"
  | "graduation"
  | "lightning"
  | "medal"
  | "profit-chart"
  | "rocket"
  | "shield"
  | "stopwatch"
  | "trophy"
  | "wallet";

type IconSubject = {
  category?: string | null;
  icon_key?: string | null;
  kind?: string | null;
  scope?: string | null;
  slug?: string | null;
};

const iconSources: Record<ChallengeIconKey, string> = {
  bull: "/icons/challenge-pixel/bull.png",
  campus: "/icons/challenge-pixel/campus.png",
  "coin-stack": "/icons/challenge-pixel/coin-stack.png",
  graduation: "/icons/challenge-pixel/graduation.png",
  lightning: "/icons/challenge-pixel/lightning.png",
  medal: "/icons/challenge-pixel/medal.png",
  "profit-chart": "/icons/challenge-pixel/profit-chart.png",
  rocket: "/icons/challenge-pixel/rocket.png",
  shield: "/icons/challenge-pixel/shield.png",
  stopwatch: "/icons/challenge-pixel/stopwatch.png",
  trophy: "/icons/challenge-pixel/trophy.png",
  wallet: "/icons/challenge-pixel/wallet.png",
};

const exactIcons: Record<string, ChallengeIconKey> = {
  "balanced-basket": "wallet",
  "beat-spy-month": "bull",
  "biggest-loss-month": "shield",
  "blue-chip-trio": "trophy",
  "bounce-back": "shield",
  "budget-stock-cash-out": "coin-stack",
  "campus-beat-spy-month": "graduation",
  "campus-biggest-loss-month": "campus",
  "campus-highest-return-month": "trophy",
  "campus-most-profit-month": "campus",
  "campus-most-profit-today": "graduation",
  "clean-sheet": "shield",
  "close-it-green": "wallet",
  "etf-duo": "profit-chart",
  "etf-easy-mode": "shield",
  "first-green-exit": "profit-chart",
  "fractional-flip": "coin-stack",
  "green-hat-trick": "trophy",
  "highest-return-month": "rocket",
  "mega-cap-step": "bull",
  "most-profit-month": "trophy",
  "most-profit-today": "stopwatch",
  "one-ticker-wonder": "rocket",
  "road-trip-returns": "rocket",
  "steady-hands": "shield",
  "tech-pair": "profit-chart",
  "three-symbol-finish": "medal",
  "tiny-stack-climb": "coin-stack",
  "two-exit-sprint": "lightning",
};

export function getChallengeIconKey(subject: IconSubject): ChallengeIconKey {
  if (subject.icon_key && subject.icon_key in iconSources) {
    return subject.icon_key as ChallengeIconKey;
  }

  if (subject.slug && exactIcons[subject.slug]) {
    return exactIcons[subject.slug];
  }

  if (subject.scope === "campus" || subject.category === "campus") return "campus";
  if (subject.category === "risk") return "shield";
  if (subject.category === "speed") return "stopwatch";
  if (subject.category === "profit") return "profit-chart";
  return subject.kind === "competition" ? "trophy" : "wallet";
}

export function ChallengeIcon({
  className = "h-8 w-8",
  icon,
  subject,
}: {
  className?: string;
  icon?: ChallengeIconKey;
  subject?: IconSubject;
}) {
  const iconKey = icon ?? getChallengeIconKey(subject ?? {});

  return (
    <Image
      alt=""
      aria-hidden="true"
      className={`${className} object-contain [image-rendering:pixelated]`}
      height={32}
      src={iconSources[iconKey]}
      unoptimized
      width={32}
    />
  );
}

export function getAchievementIconKey(icon: string | null, slug?: string | null) {
  const key = (icon ?? "").toLowerCase();

  if (key in iconSources) return key as ChallengeIconKey;
  if (slug?.startsWith("goal-")) {
    return getChallengeIconKey({ slug: slug.replace(/^goal-/, "") });
  }
  if (key === "gl" || slug === "above-water") return "profit-chart";
  if (key === "ch" || key === "ct") return "trophy";
  if (key === "1t") return "lightning";
  return "medal";
}
