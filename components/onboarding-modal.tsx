"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import logo from "@/images/logo.png";
import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";

type OnboardingModalProps = {
  initialOpen?: boolean;
  trigger?: ReactNode;
  triggerClassName?: string;
};

type StepId =
  | "welcome"
  | "cash"
  | "buy"
  | "performance"
  | "sell"
  | "friends"
  | "challenges"
  | "ready";

type Step = {
  body: string;
  icon: string;
  id: StepId;
  label: string;
  title: string;
};

const progressStorageKey = "stockzeo:onboarding-progress";
const maxStartingCash = 1000;
const defaultStartingCash = maxStartingCash;
const overLimitCopy =
  "Start with $1,000 for now. You can add more virtual cash later.";

const steps: Step[] = [
  {
    body: "Start with virtual cash, buy and sell stocks, and learn how the market works without risking real money.",
    icon: "/onboarding-icons/welcome-mark.png",
    id: "welcome",
    label: "Welcome",
    title: "Practice trading with fake money.",
  },
  {
    body: "This is your practice money. Use it to place paper trades.",
    icon: "/onboarding-icons/add-cash.png",
    id: "cash",
    label: "Add cash",
    title: "Add virtual cash.",
  },
  {
    body: "Search a ticker, choose how many shares, and place a paper trade.",
    icon: "/onboarding-icons/buy-stocks.png",
    id: "buy",
    label: "Buy stocks",
    title: "Buy your first stock.",
  },
  {
    body: "Your dashboard shows your virtual cash, holdings, and daily performance.",
    icon: "/onboarding-icons/performance.png",
    id: "performance",
    label: "Performance",
    title: "Watch your account move.",
  },
  {
    body: "When a stock moves, you can sell shares and turn the result back into virtual cash.",
    icon: "/onboarding-icons/sell-stocks.png",
    id: "sell",
    label: "Sell stocks",
    title: "Sell to lock in gains.",
  },
  {
    body: "Follow friends, compare progress, and see who is climbing.",
    icon: "/onboarding-icons/friends.png",
    id: "friends",
    label: "Friends",
    title: "Trade with friends.",
  },
  {
    body: "Compete in timed contests with separate virtual cash and leaderboards.",
    icon: "/onboarding-icons/challenges.png",
    id: "challenges",
    label: "Challenges",
    title: "Join challenges.",
  },
  {
    body: "Your account is set up with virtual cash. Start exploring stocks, friends, and challenges.",
    icon: "/onboarding-icons/ready.png",
    id: "ready",
    label: "Ready",
    title: "You're ready.",
  },
];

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
  const [fundingAmount, setFundingAmount] = useState(defaultStartingCash);
  const [fundingInput, setFundingInput] = useState(String(defaultStartingCash));
  const [overLimitMessage, setOverLimitMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const prefersReducedMotion = useReducedMotion();
  const activeStep = steps[activeIndex];
  const isLastStep = activeIndex === steps.length - 1;
  const progressPercent = ((activeIndex + 1) / steps.length) * 100;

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
    setError("");
  }

  function setCash(amount: number) {
    const nextAmount = Math.max(1, Math.min(maxStartingCash, Math.round(amount)));

    setFundingAmount(nextAmount);
    setFundingInput(String(nextAmount));
    setOverLimitMessage(amount > maxStartingCash ? overLimitCopy : "");
  }

  function updateFundingInput(value: string) {
    setFundingInput(value);

    if (value === "") {
      setOverLimitMessage("");
      return;
    }

    const parsedValue = Number(value);

    if (!Number.isFinite(parsedValue)) {
      return;
    }

    setCash(parsedValue);
  }

  function settleFundingInput() {
    if (fundingInput === "") {
      setCash(1);
    }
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

  const variants = prefersReducedMotion
    ? {
        enter: { opacity: 0 },
        center: { opacity: 1 },
        exit: { opacity: 0 },
      }
    : {
        enter: (movement: number) => ({
          opacity: 0,
          x: movement > 0 ? 18 : -18,
        }),
        center: { opacity: 1, x: 0 },
        exit: (movement: number) => ({
          opacity: 0,
          x: movement > 0 ? -18 : 18,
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
            className="fixed inset-0 z-50 flex min-h-[100dvh] flex-col overflow-y-auto bg-[#0B1426] text-white"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
            role="dialog"
            transition={{ duration: 0.18 }}
          >
            <MobileProgress activeIndex={activeIndex} progressPercent={progressPercent} />

            <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5 sm:px-8 md:py-7">
              <Image alt="StockZeo" className="h-auto w-32" priority src={logo} />
              <button
                className="hidden rounded-md px-3 py-2 text-sm font-medium text-[#93A3BD] transition hover:bg-white/[0.05] hover:text-white md:block"
                disabled={isSaving}
                onClick={completeOnboarding}
                type="button"
              >
                Skip setup
              </button>
            </header>

            <div className="mx-auto flex w-full max-w-5xl flex-1 gap-10 px-5 pb-6 sm:px-8 md:items-start md:pt-6">
              <StepRail activeIndex={activeIndex} onSelect={goToStep} />

              <main className="flex min-w-0 flex-1 items-start justify-center md:min-h-[520px] md:pt-3">
                <AnimatePresence custom={direction} mode="wait">
                  <motion.section
                    animate="center"
                    className="w-full max-w-[560px]"
                    custom={direction}
                    exit="exit"
                    initial="enter"
                    key={activeStep.id}
                    transition={{ duration: prefersReducedMotion ? 0.1 : 0.23, ease: "easeOut" }}
                    variants={variants}
                  >
                    <Image
                      alt=""
                      className="h-20 w-20 [image-rendering:pixelated] sm:h-24 sm:w-24"
                      height={96}
                      priority
                      src={activeStep.icon}
                      unoptimized
                      width={96}
                    />
                    <h2
                      className="mt-8 text-[2.35rem] font-semibold leading-[1.08] tracking-[-0.05em] text-[#F6F8FC] sm:text-[3rem]"
                      id="stockzeo-onboarding-title"
                    >
                      {activeStep.title}
                    </h2>
                    <p className="mt-5 max-w-[500px] text-base font-medium leading-7 text-[#93A3BD]">
                      {activeStep.body}
                    </p>

                    <StepExample
                      fundingAmount={fundingAmount}
                      fundingInput={fundingInput}
                      id={activeStep.id}
                      onCashChange={updateFundingInput}
                      onCashPreset={setCash}
                      onCashSettle={settleFundingInput}
                      overLimitMessage={overLimitMessage}
                    />
                  </motion.section>
                </AnimatePresence>
              </main>
            </div>

            <NavigationBar
              activeIndex={activeIndex}
              error={error}
              isLastStep={isLastStep}
              isSaving={isSaving}
              onBack={() => goToStep(activeIndex - 1)}
              onComplete={completeOnboarding}
              onContinue={() => goToStep(activeIndex + 1)}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

function MobileProgress({
  activeIndex,
  progressPercent,
}: {
  activeIndex: number;
  progressPercent: number;
}) {
  return (
    <div className="md:hidden">
      <div className="h-1 bg-white/10">
        <motion.div
          animate={{ width: `${progressPercent}%` }}
          className="h-full bg-[#11B982]"
          transition={{ duration: 0.22 }}
        />
      </div>
      <p className="px-5 pt-4 text-xs font-medium text-[#72849F]">
        Step {activeIndex + 1} of {steps.length}
      </p>
    </div>
  );
}

function StepRail({
  activeIndex,
  onSelect,
}: {
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  return (
    <aside className="hidden w-52 shrink-0 border-r border-white/10 pr-8 md:block">
      <nav aria-label="Onboarding steps" className="space-y-1">
        {steps.map((step, index) => {
          const isActive = index === activeIndex;
          const isDone = index < activeIndex;

          return (
            <button
              aria-current={isActive ? "step" : undefined}
              className={`flex w-full items-center gap-3 rounded-md px-2 py-3 text-left text-sm transition ${
                isActive ? "text-white" : "text-[#72849F] hover:text-white"
              }`}
              key={step.id}
              onClick={() => onSelect(index)}
              type="button"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isActive || isDone ? "bg-[#11B982]" : "bg-white/20"
                }`}
              />
              {step.label}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

function StepExample({
  fundingAmount,
  fundingInput,
  id,
  onCashChange,
  onCashPreset,
  onCashSettle,
  overLimitMessage,
}: {
  fundingAmount: number;
  fundingInput: string;
  id: StepId;
  onCashChange: (value: string) => void;
  onCashPreset: (amount: number) => void;
  onCashSettle: () => void;
  overLimitMessage: string;
}) {
  if (id === "cash") {
    return (
      <div className="mt-10 border-t border-white/10 pt-7">
        <label className="text-sm font-medium text-[#93A3BD]" htmlFor="onboarding-cash">
          Starting virtual cash
        </label>
        <div className="mt-3 flex items-center rounded-lg border border-white/15 bg-white/[0.025] px-4 focus-within:border-[#11B982]">
          <span className="text-xl text-[#72849F]">$</span>
          <input
            aria-describedby={overLimitMessage ? "onboarding-cash-error" : "onboarding-cash-note"}
            className="w-full bg-transparent px-2 py-4 text-2xl font-semibold text-white outline-none"
            id="onboarding-cash"
            inputMode="numeric"
            max={maxStartingCash}
            min="1"
            onBlur={onCashSettle}
            onChange={(event) => onCashChange(event.target.value)}
            type="number"
            value={fundingInput}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {[100, 250, 500, 1000].map((amount) => (
            <button
              className={`rounded-md border px-4 py-2 text-sm font-medium transition ${
                amount === fundingAmount
                  ? "border-[#11B982] bg-[#11B982]/10 text-white"
                  : "border-white/10 text-[#93A3BD] hover:border-white/25"
              }`}
              key={amount}
              onClick={() => onCashPreset(amount)}
              type="button"
            >
              {formatCurrency(amount)}
            </button>
          ))}
        </div>
        {overLimitMessage ? (
          <p className="mt-4 text-sm font-medium leading-6 text-[#FFCB77]" id="onboarding-cash-error" role="alert">
            {overLimitMessage}
          </p>
        ) : (
          <p className="mt-4 text-sm leading-6 text-[#72849F]" id="onboarding-cash-note">
            Up to $1,000 during setup. This is not real money.
          </p>
        )}
      </div>
    );
  }

  if (id === "buy") {
    return (
      <div className="mt-10 space-y-3 border-t border-white/10 pt-7">
        <div className="flex items-center justify-between rounded-lg border border-white/10 px-4 py-3">
          <span className="text-sm text-[#72849F]">Search ticker</span>
          <span className="font-medium text-white">AAPL</span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-white/10 px-4 py-3">
          <span>
            <span className="block font-medium text-white">Apple</span>
            <span className="text-xs text-[#72849F]">1 share · paper trade</span>
          </span>
          <button
            className="rounded-md bg-[#11B982] px-5 py-2 text-sm font-semibold text-[#071822]"
            type="button"
          >
            Buy
          </button>
        </div>
      </div>
    );
  }

  if (id === "performance") {
    return (
      <div className="mt-10 divide-y divide-white/10 border-y border-white/10">
        <ExampleRow label="Virtual cash" value="$640.00" />
        <ExampleRow label="Holdings" value="$372.00" />
        <ExampleRow accent label="Today" value="+$12.00" />
      </div>
    );
  }

  if (id === "sell") {
    return (
      <div className="mt-10 divide-y divide-white/10 rounded-lg border border-white/10 px-5">
        <ExampleRow label="Bought AAPL at" value="$100" />
        <ExampleRow label="Sold at" value="$112" />
        <ExampleRow accent label="Gain" value="+$12 fake profit" />
      </div>
    );
  }

  if (id === "friends") {
    return (
      <div className="mt-10 divide-y divide-white/10 border-y border-white/10">
        <ExampleRow accent label="1  You" value="+8.4%" />
        <ExampleRow label="2  Maya" value="+5.2%" />
        <ExampleRow label="3  Devon" value="+3.1%" />
      </div>
    );
  }

  if (id === "challenges") {
    return (
      <div className="mt-10 rounded-lg border border-white/10 p-5">
        <p className="font-medium text-white">Weekend Market Sprint</p>
        <p className="mt-1 text-sm text-[#72849F]">2 days left · $500 separate virtual cash</p>
        <div className="mt-5 h-1 rounded-full bg-white/10">
          <div className="h-full w-2/3 rounded-full bg-[#11B982]" />
        </div>
      </div>
    );
  }

  if (id === "ready") {
    return (
      <div className="mt-10 border-t border-white/10 pt-7">
        <p className="text-sm text-[#72849F]">Your starting virtual cash</p>
        <p className="mt-2 text-3xl font-semibold tracking-tight text-white">
          {formatCurrency(fundingAmount)}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-10 divide-y divide-white/10 border-y border-white/10">
      <ExampleRow label="Starting cash" value="Virtual only" />
      <ExampleRow accent label="Orders" value="Paper trades" />
    </div>
  );
}

function ExampleRow({
  accent,
  label,
  value,
}: {
  accent?: boolean;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-4 text-sm">
      <span className="text-[#93A3BD]">{label}</span>
      <span className={`font-semibold ${accent ? "text-[#11B982]" : "text-white"}`}>
        {value}
      </span>
    </div>
  );
}

function NavigationBar({
  activeIndex,
  error,
  isLastStep,
  isSaving,
  onBack,
  onComplete,
  onContinue,
}: {
  activeIndex: number;
  error: string;
  isLastStep: boolean;
  isSaving: boolean;
  onBack: () => void;
  onComplete: () => void;
  onContinue: () => void;
}) {
  return (
    <footer className="sticky bottom-0 mt-auto border-t border-white/10 bg-[#0B1426]/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p className="order-3 text-center text-xs leading-5 text-[#72849F] sm:order-2 sm:max-w-xs">
          StockZeo uses simulated money. No real securities are purchased.
        </p>
        <div className="order-2 flex flex-col gap-2 sm:order-1 sm:flex-row">
          <button
            className="w-full rounded-md border border-white/15 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/[0.04] disabled:opacity-40 sm:w-auto"
            disabled={activeIndex === 0 || isSaving}
            onClick={onBack}
            type="button"
          >
            Back
          </button>
          <button
            className="w-full rounded-md border border-transparent px-5 py-3 text-sm font-medium text-[#93A3BD] transition hover:text-white md:hidden"
            disabled={isSaving}
            onClick={onComplete}
            type="button"
          >
            Skip setup
          </button>
        </div>
        <div className="order-1 sm:order-3">
          {error ? (
            <p className="mb-2 text-sm font-medium text-[#FFCB77]" role="alert">
              {error}
            </p>
          ) : null}
          <button
            className="w-full rounded-md bg-[#11B982] px-7 py-3 text-sm font-semibold text-[#071822] transition hover:bg-[#17c88d] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            disabled={isSaving}
            onClick={isLastStep ? onComplete : onContinue}
            type="button"
          >
            {isSaving ? "Saving..." : isLastStep ? "Enter dashboard" : "Continue"}
          </button>
        </div>
      </div>
    </footer>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 0,
    style: "currency",
  }).format(value);
}
