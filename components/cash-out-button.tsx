"use client";

import { useState, useTransition } from "react";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 2,
    style: "currency",
  }).format(value);
}

export default function CashOutButton({
  currentPrice,
  maxShares,
  onComplete,
  symbol,
  variant = "default",
}: {
  currentPrice: number;
  maxShares: number;
  onComplete?: () => void;
  symbol: string;
  variant?: "default" | "muted";
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<"dollars" | "shares">("dollars");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const cleanSymbol = symbol.trim().toUpperCase();
  const maxValue = maxShares * currentPrice;
  const amountNumber = Number(amount);
  const estimatedShares =
    mode === "dollars" && currentPrice > 0
      ? amountNumber / currentPrice
      : amountNumber;

  function runCashOut() {
    startTransition(async () => {
      setMessage("");
      const response = await fetch("/api/trade", {
        body: JSON.stringify({
          dollarAmount: mode === "dollars" ? amountNumber : undefined,
          orderMode: mode,
          quantity: mode === "shares" ? amountNumber : undefined,
          side: "sell",
          symbol: cleanSymbol,
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        setMessage(data.error ?? "Unable to cash out.");
        return;
      }

      setMessage(`Cashed out ${cleanSymbol}.`);
      setAmount("");
      onComplete?.();
    });
  }

  return (
    <>
      <button
        className={`rounded-full px-3 py-2 text-xs font-black transition ${
          variant === "muted"
            ? "bg-white/[0.06] text-zinc-300 hover:bg-white/[0.1] hover:text-white"
            : "bg-emerald-300 text-black hover:bg-emerald-200"
        }`}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setIsOpen(true);
        }}
        type="button"
      >
        Cash out
      </button>

      {isOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 px-5">
          <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#111a2d] p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-500">
                  Cash out position
                </p>
                <h2 className="mt-2 text-3xl font-black">{cleanSymbol}</h2>
              </div>
              <button
                className="rounded-full bg-white/[0.08] px-3 py-2 text-xs font-black text-zinc-300"
                onClick={() => setIsOpen(false)}
                type="button"
              >
                Close
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 rounded-full bg-black/20 p-1 text-sm font-bold">
              {(["dollars", "shares"] as const).map((option) => (
                <button
                  className={`rounded-full px-4 py-2 transition ${
                    mode === option
                      ? "bg-emerald-300 text-black"
                      : "text-zinc-400 hover:text-white"
                  }`}
                  key={option}
                  onClick={() => setMode(option)}
                  type="button"
                >
                  {option === "dollars" ? "Dollars" : "Shares"}
                </button>
              ))}
            </div>

            <label className="mt-5 block text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
              {mode === "dollars" ? "Cash out amount" : "Shares to sell"}
            </label>
            <input
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-lg font-bold outline-none transition focus:border-emerald-300"
              max={mode === "dollars" ? maxValue : maxShares}
              min="0"
              onChange={(event) => setAmount(event.target.value)}
              step={mode === "dollars" ? "0.01" : "0.000001"}
              type="number"
              value={amount}
            />

            <div className="mt-5 space-y-3 text-sm font-bold">
              <Row label="Available value" value={formatCurrency(maxValue)} />
              <Row label="Available shares" value={maxShares.toLocaleString()} />
              <Row label="Estimated shares" value={Number(estimatedShares || 0).toFixed(6)} />
              <Row label="Market price" value={formatCurrency(currentPrice)} />
            </div>

            <button
              className="mt-6 w-full rounded-xl bg-emerald-300 px-4 py-3 text-sm font-black text-black transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={
                isPending ||
                !Number.isFinite(amountNumber) ||
                amountNumber <= 0 ||
                estimatedShares > maxShares
              }
              onClick={runCashOut}
              type="button"
            >
              {isPending ? "Working..." : "Cash out"}
            </button>
            {message ? (
              <p className="mt-4 rounded-xl bg-black/20 p-3 text-sm font-bold text-zinc-200">
                {message}
              </p>
            ) : null}
          </section>
        </div>
      ) : null}
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-zinc-500">{label}</span>
      <span className="text-right text-zinc-100">{value}</span>
    </div>
  );
}
