"use client";

import PerformanceChart from "@/components/performance-chart";
import { starterWatchlistSymbols } from "@/lib/onboarding/constants";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";

type OnboardingModalProps = {
  initialOpen?: boolean;
  trigger?: ReactNode;
  triggerClassName?: string;
};

type SceneProps = {
  active: boolean;
  fundingAmount: number;
  onFundingChange: (amount: number) => void;
  overLimitMessage: string;
};

type Step = {
  eyebrow: string;
  focus: string;
  id: string;
  layout: "center" | "left" | "split" | "wide";
  Scene: ComponentType<SceneProps>;
  summary: string;
  title: string;
};

const progressStorageKey = "stockzeo:onboarding-progress";
const defaultFundingAmount = 1000;

const steps: Step[] = [
  {
    eyebrow: "Setup",
    focus: "$100,000 sandbox, $1,000 opening bankroll",
    id: "welcome",
    layout: "center",
    Scene: WelcomeScene,
    summary:
      "Start in a simulated market with paper trades, real platform flows, and no real securities purchased.",
    title: "Learn the market without risking the rent.",
  },
  {
    eyebrow: "Dashboard",
    focus: "Balance, graph, holdings, activity",
    id: "dashboard",
    layout: "wide",
    Scene: DashboardScene,
    summary:
      "Your home base brings together account value, performance, positions, recent orders, and market context.",
    title: "Your dashboard is the cockpit.",
  },
  {
    eyebrow: "Watchlist",
    focus: starterWatchlistSymbols.join("  "),
    id: "watchlist",
    layout: "split",
    Scene: WatchlistScene,
    summary:
      "We seed familiar symbols so your first session has names worth opening, comparing, and following.",
    title: "Start with a watchlist that feels alive.",
  },
  {
    eyebrow: "Trading",
    focus: "Market orders, virtual cash, server checks",
    id: "trading",
    layout: "left",
    Scene: TradingScene,
    summary:
      "StockZeo checks prices and buying power on the server before a simulated order touches your account.",
    title: "Place paper trades like the real workflow.",
  },
  {
    eyebrow: "Friends",
    focus: "Profiles, rankings, friend activity",
    id: "friends",
    layout: "split",
    Scene: FriendsScene,
    summary:
      "Follow friends, compare performance, and turn paper trading into a low-pressure learning competition.",
    title: "Learn faster when the market has people in it.",
  },
  {
    eyebrow: "Challenges",
    focus: "Timed competitions and separate bankrolls",
    id: "challenges",
    layout: "wide",
    Scene: ChallengesScene,
    summary:
      "Challenges give you focused contests with their own cash, trade history, goals, and leaderboard pressure.",
    title: "Compete without touching your main portfolio.",
  },
  {
    eyebrow: "Risk",
    focus: "Volatility, drawdowns, diversification",
    id: "risk",
    layout: "split",
    Scene: RiskScene,
    summary:
      "Prices move. Drawdowns happen. The point is to practice reading risk before real money enters the room.",
    title: "Make volatility visible.",
  },
  {
    eyebrow: "Funding",
    focus: "Choose your opening simulated cash",
    id: "funding",
    layout: "left",
    Scene: FundingScene,
    summary:
      "Set a smaller opening bankroll to keep early trades intentional. You can add more virtual cash later.",
    title: "Pick a starting amount that teaches discipline.",
  },
  {
    eyebrow: "Ready",
    focus: "Watchlist, profile, virtual cash",
    id: "ready",
    layout: "center",
    Scene: ReadyScene,
    summary:
      "Your account is staged with a starter watchlist, an opening bankroll, and the product map you need.",
    title: "Ready to start trading.",
  },
];

const tickerTape = [
  ["AAPL", "+1.18%", "$214.42"],
  ["NVDA", "+2.41%", "$139.77"],
  ["SPY", "-0.28%", "$592.13"],
  ["QQQ", "+0.64%", "$509.80"],
];

const chartBaseTime = new Date("2026-05-22T16:00:00Z").getTime();
const chartPoints = Array.from({ length: 22 }, (_, index) => ({
  timestamp: chartBaseTime - (21 - index) * 60 * 60 * 1000,
  value:
    940 +
    index * 4.8 +
    Math.sin(index / 1.5) * 22 +
    (index > 14 ? (index - 14) * 9 : 0),
}));

function getStoredProgressIndex() {
  if (typeof window === "undefined") {
    return 0;
  }

  const storedIndex = Number(window.localStorage.getItem(progressStorageKey));

  return Number.isInteger(storedIndex) && storedIndex >= 0 && storedIndex < steps.length
    ? storedIndex
    : 0;
}

export default function OnboardingModal({
  initialOpen = false,
  trigger,
  triggerClassName,
}: OnboardingModalProps) {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [activeIndex, setActiveIndex] = useState(() => getStoredProgressIndex());
  const [direction, setDirection] = useState(1);
  const [fundingAmount, setFundingAmount] = useState(defaultFundingAmount);
  const [overLimitMessage, setOverLimitMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const prefersReducedMotion = useReducedMotion();
  const activeStep = steps[activeIndex];
  const isLastStep = activeIndex === steps.length - 1;
  const progressPercent = Math.round(((activeIndex + 1) / steps.length) * 100);

  useEffect(() => {
    if (isOpen) {
      window.localStorage.setItem(progressStorageKey, String(activeIndex));
    }
  }, [activeIndex, isOpen]);

  function openOnboarding() {
    setActiveIndex(getStoredProgressIndex());
    setIsOpen(true);
  }

  function goToStep(index: number) {
    const nextIndex = Math.min(steps.length - 1, Math.max(0, index));

    setDirection(nextIndex >= activeIndex ? 1 : -1);
    setActiveIndex(nextIndex);
  }

  function updateFundingAmount(amount: number) {
    if (amount > 1000) {
      setOverLimitMessage(
        "Start with $1,000 for now. You can add more virtual cash later from the homepage."
      );
      setFundingAmount(1000);
      return;
    }

    setOverLimitMessage("");
    setFundingAmount(Math.max(1, Math.round(amount)));
  }

  async function completeOnboarding() {
    setError("");
    setIsSaving(true);

    try {
      const response = await fetch("/api/onboarding/complete", {
        body: JSON.stringify({ startingCash: fundingAmount }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const payload = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to update onboarding.");
      }

      window.localStorage.removeItem(progressStorageKey);
      setIsOpen(false);
      setActiveIndex(0);
      setDirection(1);
    } catch (completeError) {
      setError(
        completeError instanceof Error
          ? completeError.message
          : "Unable to update onboarding."
      );
    } finally {
      setIsSaving(false);
    }
  }

  const sceneProps = useMemo<SceneProps>(
    () => ({
      active: isOpen,
      fundingAmount,
      onFundingChange: updateFundingAmount,
      overLimitMessage,
    }),
    [fundingAmount, isOpen, overLimitMessage]
  );

  const variants = prefersReducedMotion
    ? {
        enter: { opacity: 0 },
        center: { opacity: 1 },
        exit: { opacity: 0 },
      }
    : {
        enter: (movement: number) => ({
          opacity: 0,
          scale: 0.985,
          x: movement > 0 ? 48 : -48,
          filter: "blur(12px)",
        }),
        center: {
          opacity: 1,
          scale: 1,
          x: 0,
          filter: "blur(0px)",
        },
        exit: (movement: number) => ({
          opacity: 0,
          scale: 0.985,
          x: movement > 0 ? -48 : 48,
          filter: "blur(12px)",
        }),
      };

  return (
    <>
      {trigger ? (
        <button className={triggerClassName} onClick={openOnboarding} type="button">
          {trigger}
        </button>
      ) : null}

      <AnimatePresence>
        {isOpen ? (
          <motion.div
            animate={{ opacity: 1 }}
            aria-labelledby="stockzeo-onboarding-title"
            aria-modal="true"
            className="fixed inset-0 z-50 overflow-hidden bg-[#050914] text-white"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            role="dialog"
            transition={{ duration: 0.22 }}
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(87,158,191,0.22),transparent_34%),radial-gradient(circle_at_76%_20%,rgba(45,212,191,0.13),transparent_30%),linear-gradient(145deg,#050914_0%,#0B1426_52%,#08101f_100%)]" />
            <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/40 to-transparent" />

            <div className="relative mx-auto flex h-[100dvh] w-full max-w-[1700px] flex-col px-4 py-4 sm:px-6 lg:px-8">
              <header className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#579EBF] text-sm font-black text-black">
                    SZ
                  </span>
                  <div>
                    <p className="text-sm font-black">StockZeo</p>
                    <p className="text-xs font-bold text-zinc-500">
                      Guided market setup
                    </p>
                  </div>
                </div>
                <button
                  className="rounded-full border border-white/15 px-4 py-2 text-xs font-black text-zinc-300 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={isSaving}
                  onClick={completeOnboarding}
                  type="button"
                >
                  Skip setup
                </button>
              </header>

              <div className="grid min-h-0 flex-1 gap-5 py-5 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[270px_minmax(0,1fr)]">
                <StepRail
                  activeIndex={activeIndex}
                  onSelect={goToStep}
                  progressPercent={progressPercent}
                  steps={steps}
                />

                <main className="relative min-h-0 overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.035] shadow-2xl shadow-black/30">
                  <AnimatePresence custom={direction} mode="wait">
                    <motion.section
                      animate="center"
                      className={`grid h-full min-h-0 gap-6 p-5 sm:p-7 xl:p-9 ${getLayoutClass(activeStep.layout)}`}
                      custom={direction}
                      exit="exit"
                      initial="enter"
                      key={activeStep.id}
                      transition={{
                        duration: prefersReducedMotion ? 0.12 : 0.46,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      variants={variants}
                    >
                      <motion.div
                        animate={{ opacity: 1, y: 0 }}
                        className="relative z-10 flex min-h-0 flex-col justify-center"
                        initial={{ opacity: 0, y: 18 }}
                        transition={{ delay: 0.08, duration: 0.35 }}
                      >
                        <p className="text-xs font-black uppercase tracking-[0.18em] text-[#579EBF]">
                          {activeStep.eyebrow}
                        </p>
                        <h2
                          className="mt-4 max-w-4xl text-4xl font-black leading-[0.95] tracking-tight sm:text-5xl xl:text-7xl"
                          id="stockzeo-onboarding-title"
                        >
                          {activeStep.title}
                        </h2>
                        <p className="mt-6 max-w-2xl text-base font-semibold leading-7 text-zinc-300 sm:text-lg">
                          {activeStep.summary}
                        </p>
                        <p className="mt-6 w-fit border-l-2 border-emerald-300 pl-4 text-sm font-black text-emerald-200">
                          {activeStep.focus}
                        </p>
                      </motion.div>

                      <motion.div
                        animate={{ opacity: 1, y: 0 }}
                        className="relative z-10 min-h-0"
                        initial={{ opacity: 0, y: 24 }}
                        transition={{ delay: 0.16, duration: 0.42 }}
                      >
                        <activeStep.Scene {...sceneProps} />
                      </motion.div>
                    </motion.section>
                  </AnimatePresence>
                </main>
              </div>

              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <button
                  className="rounded-full border border-white/15 px-5 py-3 text-sm font-black text-zinc-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                  disabled={activeIndex === 0 || isSaving}
                  onClick={() => goToStep(activeIndex - 1)}
                  type="button"
                >
                  Back
                </button>

                <div className="flex flex-1 items-center justify-center gap-2 sm:hidden">
                  {steps.map((step, index) => (
                    <button
                      aria-label={`Go to ${step.eyebrow}`}
                      className={`h-1.5 rounded-full transition-all ${
                        index === activeIndex ? "w-8 bg-[#579EBF]" : "w-3 bg-white/15"
                      }`}
                      key={step.id}
                      onClick={() => goToStep(index)}
                      type="button"
                    />
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  {error ? (
                    <p className="hidden max-w-md text-right text-xs font-bold text-red-200 sm:block">
                      {error}
                    </p>
                  ) : (
                    <p className="hidden text-xs font-black text-zinc-500 sm:block">
                      {progressPercent}% complete
                    </p>
                  )}
                  <button
                    className="rounded-full bg-emerald-300 px-6 py-3 text-sm font-black text-black shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={isSaving}
                    onClick={
                      isLastStep ? completeOnboarding : () => goToStep(activeIndex + 1)
                    }
                    type="button"
                  >
                    {isSaving ? "Saving..." : isLastStep ? "Enter dashboard" : "Continue"}
                  </button>
                </div>
              </footer>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

function getLayoutClass(layout: Step["layout"]) {
  if (layout === "center") {
    return "lg:grid-cols-1 lg:place-items-center";
  }

  if (layout === "left") {
    return "lg:grid-cols-[0.82fr_1.18fr] lg:items-center";
  }

  if (layout === "wide") {
    return "lg:grid-rows-[auto_minmax(0,1fr)]";
  }

  return "lg:grid-cols-[0.95fr_1.05fr] lg:items-center";
}

function StepRail({
  activeIndex,
  onSelect,
  progressPercent,
  steps,
}: {
  activeIndex: number;
  onSelect: (index: number) => void;
  progressPercent: number;
  steps: Step[];
}) {
  return (
    <aside className="hidden min-h-0 lg:flex lg:flex-col">
      <div className="mb-5">
        <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
          Tour progress
        </p>
        <div className="mt-3 h-1.5 rounded-full bg-white/10">
          <motion.div
            animate={{ width: `${progressPercent}%` }}
            className="h-full rounded-full bg-[#579EBF]"
            transition={{ duration: 0.35, ease: "easeOut" }}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-2">
        {steps.map((step, index) => {
          const isActive = index === activeIndex;
          const isDone = index < activeIndex;

          return (
            <button
              className={`group relative flex w-full items-center gap-3 rounded-[14px] px-3 py-3 text-left transition ${
                isActive
                  ? "bg-white/10 text-white"
                  : "text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-200"
              }`}
              key={step.id}
              onClick={() => onSelect(index)}
              type="button"
            >
              <motion.span
                animate={{
                  backgroundColor: isActive || isDone ? "#6ee7b7" : "rgba(255,255,255,0.08)",
                  color: isActive || isDone ? "#000000" : "#71717a",
                  scale: isActive ? 1.08 : 1,
                }}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-black"
              >
                {String(index + 1).padStart(2, "0")}
              </motion.span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-black">{step.eyebrow}</span>
                <span className="mt-0.5 block truncate text-xs font-bold text-zinc-500">
                  {step.focus}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}

function WelcomeScene() {
  return (
    <div className="relative mx-auto flex h-full min-h-[360px] w-full max-w-5xl items-center justify-center">
      <div className="absolute inset-0 rounded-full bg-[#579EBF]/10 blur-3xl" />
      <div className="relative w-full">
        <PerformanceChart
          ariaLabel="Animated onboarding portfolio preview"
          className="h-[260px] w-full overflow-hidden sm:h-[360px] xl:h-[420px]"
          fillColor="#22c55e"
          gradientId="onboardingWelcomeChart"
          lineColor="#6ee7b7"
          points={chartPoints}
          preserveAspectRatio="none"
          range="1d"
        />
        <motion.div
          animate={{ y: [0, -8, 0] }}
          className="absolute left-4 top-4 rounded-2xl border border-white/10 bg-black/40 px-5 py-4 shadow-2xl backdrop-blur"
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        >
          <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
            Virtual cash
          </p>
          <p className="mt-1 text-3xl font-black text-emerald-300">$100,000</p>
        </motion.div>
        <div className="absolute inset-x-0 bottom-4 flex flex-wrap justify-center gap-2">
          {tickerTape.map(([symbol, change, price], index) => (
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="rounded-full border border-white/10 bg-black/45 px-4 py-2 text-sm font-black backdrop-blur"
              initial={{ opacity: 0, y: 16 }}
              key={symbol}
              transition={{ delay: index * 0.08 }}
            >
              <span>{symbol}</span>{" "}
              <span className={change.startsWith("+") ? "text-emerald-300" : "text-red-300"}>
                {change}
              </span>{" "}
              <span className="text-zinc-500">{price}</span>
            </motion.div>
          ))}
        </div>
        <p className="mx-auto mt-5 max-w-2xl text-center text-xs font-bold leading-5 text-zinc-500">
          StockZeo uses simulated money and simulated trades. No real securities are
          purchased.
        </p>
      </div>
    </div>
  );
}

function DashboardScene() {
  return (
    <div className="grid h-full min-h-[420px] gap-4 xl:grid-cols-[1.4fr_0.8fr]">
      <section className="relative overflow-hidden rounded-[26px] border border-white/10 bg-[#0B1426] p-5">
        <Spotlight className="left-6 top-5 h-28 w-56" delay={0} />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
              Securities balance
            </p>
            <p className="mt-2 text-5xl font-black text-[#1D8B6B]">$1,000.00</p>
          </div>
          <Tooltip label="Daily movement updates after market prices refresh." />
        </div>
        <PerformanceChart
          ariaLabel="Dashboard walkthrough performance preview"
          className="mt-6 h-[250px] overflow-hidden border-y border-white/10 bg-black/10 xl:h-[320px]"
          fillColor="#22c55e"
          gradientId="onboardingDashboardChart"
          lineColor="#22c55e"
          points={chartPoints}
          preserveAspectRatio="none"
          range="1d"
        />
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Metric label="Cash" value="$1,000" />
          <Metric label="Holdings" value="$0" />
          <Metric label="Today" value="+$18.40" tone="green" />
        </div>
      </section>

      <section className="grid gap-4">
        <PreviewPanel title="Holdings preview">
          {["AAPL", "NVDA", "SPY"].map((symbol, index) => (
            <motion.div
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center justify-between border-b border-white/10 py-4 last:border-0"
              initial={{ opacity: 0, x: 18 }}
              key={symbol}
              transition={{ delay: index * 0.08 }}
            >
              <span className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-xs font-black text-black">
                  {symbol.slice(0, 2)}
                </span>
                <span className="font-black">{symbol}</span>
              </span>
              <span className="text-sm font-black text-zinc-500">Watch</span>
            </motion.div>
          ))}
        </PreviewPanel>
        <PreviewPanel title="Recent activity">
          {["Watchlist seeded", "Profile created", "Cash ready"].map((item, index) => (
            <motion.p
              animate={{ opacity: 1, y: 0 }}
              className="border-b border-white/10 py-3 text-sm font-bold text-zinc-300 last:border-0"
              initial={{ opacity: 0, y: 12 }}
              key={item}
              transition={{ delay: 0.1 + index * 0.08 }}
            >
              {item}
            </motion.p>
          ))}
        </PreviewPanel>
      </section>
    </div>
  );
}

function WatchlistScene() {
  return (
    <div className="grid h-full min-h-[420px] content-center gap-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {starterWatchlistSymbols.map((symbol, index) => (
          <motion.div
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="group relative overflow-hidden rounded-[22px] border border-white/10 bg-white/[0.055] p-5 transition hover:-translate-y-1 hover:bg-white/[0.08]"
            initial={{ opacity: 0, y: 22, scale: 0.96 }}
            key={symbol}
            transition={{ delay: index * 0.09, ease: "easeOut" }}
          >
            <div className="absolute inset-x-0 top-0 h-1 bg-[#579EBF] opacity-0 transition group-hover:opacity-100" />
            <div className="flex items-start justify-between">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-sm font-black text-black">
                {symbol.slice(0, 2)}
              </span>
              <span className="rounded-full bg-emerald-300/10 px-3 py-1 text-xs font-black text-emerald-200">
                Added
              </span>
            </div>
            <p className="mt-8 text-3xl font-black">{symbol}</p>
            <p className="mt-2 text-sm font-bold text-zinc-500">
              Open the detail page, compare movement, then decide if it belongs in a trade.
            </p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function TradingScene() {
  return (
    <div className="grid h-full min-h-[440px] content-center gap-5 xl:grid-cols-[1fr_0.85fr]">
      <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#07101f] p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
              NVDA
            </p>
            <p className="mt-2 text-5xl font-black">$139.77</p>
            <p className="mt-2 text-sm font-black text-emerald-300">+2.41% today</p>
          </div>
          <div className="rounded-full border border-white/10 bg-white/[0.06] p-1">
            <button className="rounded-full bg-emerald-300 px-5 py-2 text-sm font-black text-black">
              Buy
            </button>
            <button className="px-5 py-2 text-sm font-black text-zinc-500">Sell</button>
          </div>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <TradeField label="Order type" value="Market" />
          <TradeField label="Estimated price" value="$139.77" />
          <TradeField label="Quantity" value="3 shares" />
          <TradeField label="Virtual cash after" value="$580.69" />
        </div>
        <motion.div
          animate={{ width: ["0%", "100%", "100%"] }}
          className="mt-7 h-1.5 rounded-full bg-emerald-300"
          transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 0.8 }}
        />
        <p className="mt-4 text-sm font-bold text-zinc-400">
          The app fetches the current price server-side before a simulated order executes.
        </p>
      </section>

      <section className="grid content-center gap-3">
        {[
          ["1", "Validate cash", "Enough virtual cash for the order."],
          ["2", "Fetch price", "Frontend prices are never trusted."],
          ["3", "Record trade", "Holdings, cash, and history update together."],
        ].map(([step, title, body], index) => (
          <motion.div
            animate={{ opacity: 1, x: 0 }}
            className="border-l border-white/15 py-4 pl-5"
            initial={{ opacity: 0, x: 22 }}
            key={step}
            transition={{ delay: index * 0.12 }}
          >
            <p className="text-xs font-black text-[#579EBF]">CHECK {step}</p>
            <p className="mt-1 text-xl font-black">{title}</p>
            <p className="mt-1 text-sm font-bold text-zinc-500">{body}</p>
          </motion.div>
        ))}
      </section>
    </div>
  );
}

function FriendsScene() {
  const friends = [
    ["Ari Chen", "+8.2%", "Bought SPY"],
    ["Maya Patel", "+4.7%", "Joined Mega Cap Climb"],
    ["Jordan Lee", "-1.1%", "Sold TSLA"],
  ];

  return (
    <div className="grid h-full min-h-[430px] content-center gap-5">
      <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
        <PreviewPanel title="Friend leaderboard">
          {friends.map(([name, change, action], index) => (
            <motion.div
              animate={{ opacity: 1, x: 0 }}
              className="grid grid-cols-[36px_1fr_70px] items-center gap-3 border-b border-white/10 py-4 last:border-0"
              initial={{ opacity: 0, x: -18 }}
              key={name}
              transition={{ delay: index * 0.1 }}
            >
              <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-300 text-xs font-black text-black">
                {index + 1}
              </span>
              <span>
                <span className="block font-black">{name}</span>
                <span className="text-xs font-bold text-zinc-500">{action}</span>
              </span>
              <span
                className={`text-right text-sm font-black ${
                  change.startsWith("+") ? "text-emerald-300" : "text-red-300"
                }`}
              >
                {change}
              </span>
            </motion.div>
          ))}
        </PreviewPanel>
        <div className="grid gap-4 sm:grid-cols-3">
          {friends.map(([name, change], index) => (
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="rounded-[24px] border border-white/10 bg-white/[0.05] p-5 text-center"
              initial={{ opacity: 0, y: 22 }}
              key={name}
              transition={{ delay: 0.12 + index * 0.1 }}
            >
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#579EBF] text-sm font-black text-black">
                {name
                  .split(" ")
                  .map((part) => part[0])
                  .join("")}
              </span>
              <p className="mt-4 font-black">{name}</p>
              <p className="mt-1 text-sm font-black text-emerald-300">{change}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ChallengesScene() {
  return (
    <div className="grid h-full min-h-[420px] gap-4 xl:grid-cols-[1.1fr_0.9fr]">
      <section className="grid content-center gap-4">
        {[
          ["Earnings Sprint", "3 days left", 78, "+12.8%"],
          ["$100 Heat", "Live now", 56, "+7.4%"],
          ["Mega Cap Climb", "Starts soon", 38, "+3.1%"],
        ].map(([title, timing, progress, returnValue], index) => (
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="rounded-[24px] border border-white/10 bg-white/[0.05] p-5"
            initial={{ opacity: 0, y: 20 }}
            key={String(title)}
            transition={{ delay: index * 0.1 }}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xl font-black">{title}</p>
                <p className="mt-1 text-xs font-bold text-zinc-500">{timing}</p>
              </div>
              <p className="text-lg font-black text-emerald-300">{returnValue}</p>
            </div>
            <div className="mt-5 h-2 rounded-full bg-white/10">
              <motion.div
                animate={{ width: `${progress}%` }}
                className="h-full rounded-full bg-[#579EBF]"
                initial={{ width: "0%" }}
                transition={{ delay: 0.2 + index * 0.1, duration: 0.8 }}
              />
            </div>
          </motion.div>
        ))}
      </section>
      <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#07101f] p-6">
        <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
          Challenge account
        </p>
        <p className="mt-3 text-6xl font-black">$107.40</p>
        <p className="mt-2 text-sm font-black text-emerald-300">
          +7.4% against a $100 starting bankroll
        </p>
        <div className="mt-10 space-y-5">
          <Milestone label="Join challenge" done />
          <Milestone label="Place first challenge trade" done />
          <Milestone label="Finish above starting cash" />
        </div>
      </section>
    </div>
  );
}

function RiskScene() {
  const allocations: [string, number, string][] = [
    ["AAPL", 28, "#6ee7b7"],
    ["SPY", 32, "#579EBF"],
    ["QQQ", 22, "#a7f3d0"],
    ["Cash", 18, "#71717a"],
  ];

  return (
    <div className="grid h-full min-h-[430px] content-center gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-[28px] border border-white/10 bg-white/[0.05] p-6">
          <p className="text-sm font-black text-zinc-500">Single-stock swing</p>
          <motion.p
            animate={{ color: ["#6ee7b7", "#f87171", "#6ee7b7"] }}
            className="mt-6 text-7xl font-black"
            transition={{ duration: 3, repeat: Infinity }}
          >
            -8.6%
          </motion.p>
          <p className="mt-4 text-sm font-bold leading-6 text-zinc-400">
            Concentrated positions can move your account quickly in both directions.
          </p>
        </div>
        <div className="rounded-[28px] border border-white/10 bg-white/[0.05] p-6">
          <p className="text-sm font-black text-zinc-500">Diversified mix</p>
          <div className="mt-8 flex h-16 overflow-hidden rounded-full bg-white/10">
            {allocations.map(([label, width, color]) => (
              <motion.span
                animate={{ width: `${width}%` }}
                className="grid place-items-center text-[10px] font-black text-black"
                initial={{ width: "0%" }}
                key={label}
                style={{ backgroundColor: color }}
                transition={{ duration: 0.8 }}
              >
                {label}
              </motion.span>
            ))}
          </div>
          <p className="mt-7 text-sm font-bold leading-6 text-zinc-400">
            Diversification does not remove risk, but it can make risk easier to read.
          </p>
        </div>
      </div>
    </div>
  );
}

function FundingScene({
  fundingAmount,
  onFundingChange,
  overLimitMessage,
}: SceneProps) {
  return (
    <div className="grid h-full min-h-[430px] content-center gap-5">
      <div className="rounded-[30px] border border-white/10 bg-[#07101f] p-6">
        <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
          Opening simulated cash
        </p>
        <motion.p
          animate={{ scale: [1, 1.015, 1] }}
          className="mt-4 text-7xl font-black text-emerald-300"
          key={fundingAmount}
          transition={{ duration: 0.28 }}
        >
          {formatCurrency(fundingAmount)}
        </motion.p>
        <input
          aria-label="Choose starting simulated cash"
          className="mt-8 w-full accent-emerald-300"
          max="1000"
          min="1"
          onChange={(event) => onFundingChange(Number(event.target.value))}
          type="range"
          value={fundingAmount}
        />
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <label className="block min-w-[180px] text-sm font-black text-zinc-300">
            Enter amount
            <input
              className="mt-2 w-full rounded-[16px] border border-white/10 bg-black/30 px-4 py-3 text-lg font-black text-white outline-none focus:border-emerald-300"
              max="1000"
              min="1"
              onChange={(event) => onFundingChange(Number(event.target.value))}
              type="number"
              value={fundingAmount}
            />
          </label>
          <div className="flex-1 text-sm font-bold leading-6 text-zinc-500">
            Max during onboarding is $1,000. Keep the first few trades small and
            readable.
          </div>
        </div>
        {overLimitMessage ? (
          <p className="mt-4 rounded-2xl border border-yellow-300/20 bg-yellow-300/10 px-4 py-3 text-sm font-bold text-yellow-100">
            {overLimitMessage}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function ReadyScene({ fundingAmount }: SceneProps) {
  return (
    <div className="mx-auto grid h-full min-h-[420px] w-full max-w-4xl content-center gap-4">
      {[
        ["Starter watchlist", starterWatchlistSymbols.join(", ")],
        ["Opening simulated cash", formatCurrency(fundingAmount)],
        ["Profile setup", "Dashboard, friends, challenges, and trading unlocked"],
      ].map(([label, value], index) => (
        <motion.div
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between gap-5 border-b border-white/10 py-6 last:border-0"
          initial={{ opacity: 0, y: 16 }}
          key={label}
          transition={{ delay: index * 0.12 }}
        >
          <span className="text-sm font-black uppercase tracking-[0.14em] text-zinc-500">
            {label}
          </span>
          <span className="max-w-xl text-right text-xl font-black text-white">
            {value}
          </span>
        </motion.div>
      ))}
    </div>
  );
}

function PreviewPanel({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section className="rounded-[24px] border border-white/10 bg-white/[0.045] p-5">
      <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
        {title}
      </p>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Metric({
  label,
  tone,
  value,
}: {
  label: string;
  tone?: "green";
  value: string;
}) {
  return (
    <div>
      <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
        {label}
      </p>
      <p className={`mt-1 text-xl font-black ${tone === "green" ? "text-emerald-300" : ""}`}>
        {value}
      </p>
    </div>
  );
}

function Tooltip({ label }: { label: string }) {
  return (
    <motion.div
      animate={{ opacity: [0.75, 1, 0.75] }}
      className="max-w-[190px] rounded-2xl border border-[#579EBF]/30 bg-[#579EBF]/10 px-4 py-3 text-xs font-bold leading-5 text-sky-100"
      transition={{ duration: 3, repeat: Infinity }}
    >
      {label}
    </motion.div>
  );
}

function Spotlight({
  className,
  delay,
}: {
  className: string;
  delay: number;
}) {
  return (
    <motion.span
      animate={{ opacity: [0.2, 0.65, 0.2], scale: [1, 1.04, 1] }}
      className={`absolute rounded-[28px] border border-[#579EBF]/60 shadow-[0_0_60px_rgba(87,158,191,0.35)] ${className}`}
      transition={{ delay, duration: 2.8, repeat: Infinity }}
    />
  );
}

function TradeField({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-white/10 pb-4">
      <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
        {label}
      </p>
      <p className="mt-2 text-xl font-black">{value}</p>
    </div>
  );
}

function Milestone({ done, label }: { done?: boolean; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={`grid h-8 w-8 place-items-center rounded-full text-xs font-black ${
          done ? "bg-emerald-300 text-black" : "bg-white/10 text-zinc-500"
        }`}
      >
        {done ? "OK" : ""}
      </span>
      <span className="font-black text-zinc-200">{label}</span>
    </div>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 0,
    style: "currency",
  }).format(value);
}
