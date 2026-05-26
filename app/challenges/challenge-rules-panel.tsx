"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const challengeRules = [
  {
    description: "Every challenge starts with the cash amount shown.",
    icon: "bankroll",
    title: "Use starting bankroll",
  },
  {
    description: "You can only trade with challenge funds.",
    icon: "deposits",
    title: "No outside deposits",
  },
  {
    description: "All trades are tracked and count toward your return.",
    icon: "trades",
    title: "Trade log counts",
  },
  {
    description: "Challenge mode uses a restricted trading experience.",
    icon: "restrictions",
    title: "UI restrictions",
  },
] as const;

function RuleIcon({ icon }: { icon: (typeof challengeRules)[number]["icon"] }) {
  const sources = {
    bankroll: "/icons/stockzeo-pixel/rule-bankroll.png",
    deposits: "/icons/stockzeo-pixel/rule-no-deposits.png",
    restrictions: "/icons/stockzeo-pixel/rule-restrictions.png",
    trades: "/icons/stockzeo-pixel/rule-trade-log.png",
  };

  return (
    <Image
      alt=""
      aria-hidden="true"
      className="h-8 w-8 shrink-0 [image-rendering:pixelated]"
      height={32}
      src={sources[icon]}
      unoptimized
      width={32}
    />
  );
}

export default function ChallengeRulesPanel() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  return (
    <>
      <section>
        <h2 className="text-lg font-bold text-white">Challenge rules</h2>
        <div className="mt-5 space-y-5">
          {challengeRules.map((rule) => (
            <div className="flex items-start gap-4" key={rule.title}>
              <RuleIcon icon={rule.icon} />
              <span>
                <span className="block text-sm font-bold text-zinc-100">
                  {rule.title}
                </span>
                <span className="mt-0.5 block text-xs font-medium leading-5 text-zinc-400">
                  {rule.description}
                </span>
              </span>
            </div>
          ))}
        </div>
        <button
          className="mt-6 flex items-center gap-3 text-sm font-bold text-emerald-400 transition hover:text-emerald-300"
          onClick={() => setIsOpen(true)}
          type="button"
        >
          Learn more about challenge rules
          <span aria-hidden="true" className="text-lg">
            {"\u2192"}
          </span>
        </button>
      </section>

      {isOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 px-5 backdrop-blur-sm">
          <button
            aria-label="Close challenge rules"
            className="absolute inset-0"
            onClick={() => setIsOpen(false)}
            type="button"
          />
          <section
            aria-labelledby="challenge-rules-title"
            aria-modal="true"
            className="relative z-10 w-full max-w-lg rounded-2xl border border-white/10 bg-[#0d1728] p-6 shadow-2xl"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold" id="challenge-rules-title">
                  Challenge rules
                </h2>
                <p className="mt-2 text-sm font-medium leading-6 text-zinc-400">
                  Your challenge account is separate from your regular StockZeo
                  portfolio.
                </p>
              </div>
              <button
                aria-label="Close challenge rules"
                className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-lg text-zinc-300 transition hover:bg-white/10 hover:text-white"
                onClick={() => setIsOpen(false)}
                type="button"
              >
                {"\u00d7"}
              </button>
            </div>
            <div className="mt-6 space-y-5">
              {challengeRules.map((rule) => (
                <div className="flex items-start gap-4" key={`modal-${rule.title}`}>
                  <RuleIcon icon={rule.icon} />
                  <span>
                    <span className="block text-sm font-bold text-white">
                      {rule.title}
                    </span>
                    <span className="mt-1 block text-sm font-medium leading-6 text-zinc-400">
                      {rule.description}
                    </span>
                  </span>
                </div>
              ))}
            </div>
            <button
              className="mt-7 w-full rounded-lg bg-emerald-400 px-4 py-3 text-sm font-bold text-[#071625] transition hover:bg-emerald-300"
              onClick={() => setIsOpen(false)}
              type="button"
            >
              Got it
            </button>
          </section>
        </div>
      ) : null}
    </>
  );
}
