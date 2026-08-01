"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { useDialogAccessibility } from "@/components/use-dialog-accessibility";
import { trackProductEvent } from "@/lib/analytics/events";

type WithdrawHolding = {
  company_name: string | null;
  current_price: number | null;
  id: number;
  quantity: number | null;
  symbol: string | null;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 2,
    style: "currency",
  }).format(value);
}

function getHoldingValue(holding: WithdrawHolding) {
  return Number(holding.quantity ?? 0) * Number(holding.current_price ?? 0);
}

export default function WithdrawButton({ holdings }: { holdings: WithdrawHolding[] }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busySymbol, setBusySymbol] = useState("");
  const [isPending, startTransition] = useTransition();
  const [confirmation, setConfirmation] = useState<WithdrawHolding | null>(null);
  const clientOrderIdRef = useRef(crypto.randomUUID());
  const dialogRef = useDialogAccessibility({ isOpen, onClose: closeModal });
  const sortedHoldings = [...holdings].sort(
    (left, right) => getHoldingValue(right) - getHoldingValue(left),
  );

  function closeModal() {
    if (!isPending) {
      setMessage("");
      setIsOpen(false);
    }
  }

  function cashOutAll(holding: WithdrawHolding) {
    const symbol = holding.symbol?.trim().toUpperCase() ?? "";
    const quantity = Number(holding.quantity ?? 0);

    if (!symbol || quantity <= 0) {
      setMessage("This position cannot be sold.");
      return;
    }

    setBusySymbol(symbol);
    startTransition(async () => {
      setMessage("");

      try {
        const response = await fetch("/api/trade", {
          body: JSON.stringify({
            orderMode: "shares",
            quantity,
            side: "sell",
            symbol,
            clientOrderId: clientOrderIdRef.current,
          }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        });
        const data = (await response.json()) as {
          error?: string;
          execution?: { price: number; quantity: number; replayed?: boolean; totalAmount: number };
        };

        if (!response.ok) {
          setMessage(data.error ?? "The position could not be sold. Try again.");
          setBusySymbol("");
          return;
        }

        setMessage(
          data.execution
            ? `${data.execution.replayed ? "Previously sold" : "Sold"} ${data.execution.quantity.toFixed(6)} ${symbol} at ${formatCurrency(data.execution.price)} for ${formatCurrency(data.execution.totalAmount)} in virtual cash.`
            : `Sold the full ${symbol} position.`
        );
        clientOrderIdRef.current = crypto.randomUUID();
        trackProductEvent("trade_completed", {
          challenge: false,
          orderMode: "shares",
          replayed: Boolean(data.execution?.replayed),
          side: "sell",
        });
        setConfirmation(null);
        router.refresh();
        window.setTimeout(() => {
          setBusySymbol("");
          setIsOpen(false);
          setMessage("");
        }, 500);
      } catch {
        setMessage(
          "The sale status could not be confirmed. Retry safely to retrieve the same order receipt."
        );
        setBusySymbol("");
      }
    });
  }

  return (
    <>
      <button
        className="flex aspect-square w-full flex-col items-start justify-between rounded-[15px] bg-[#181d2d] p-5 text-left transition duration-200 hover:bg-[#1f2638]"
        onClick={() => setIsOpen(true)}
        type="button"
      >
        <Image
          alt=""
          aria-hidden="true"
          className="h-12 w-12 [image-rendering:pixelated]"
          height={48}
          src="/icons/stockzeo-pixel/action-withdraw.png"
          unoptimized
          width={48}
        />
        <span className="block text-xl font-black leading-none text-white">
          Sell Positions
        </span>
      </button>

      {isOpen ? (
        <div
          aria-labelledby="sell-positions-title"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
          onClick={closeModal}
          role="dialog"
        >
          <section
            className="w-full max-w-lg rounded-[20px] border border-white/10 bg-[#10192d] p-5 text-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            ref={dialogRef as React.Ref<HTMLElement>}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-3xl font-black tracking-tight" id="sell-positions-title">Sell positions</h2>
                <p className="mt-1 text-sm font-bold text-zinc-400">
                  Sell an entire simulated holding using the latest executable quote.
                </p>
              </div>
              <button
                className="grid h-10 w-10 place-items-center rounded-full bg-white/6 text-lg font-black leading-none text-zinc-300 transition hover:bg-white/10 hover:text-white"
                onClick={closeModal}
                type="button"
                aria-label="Close sell positions dialog"
              >
                ×
              </button>
            </div>

            <div className="mt-5 max-h-[420px] overflow-y-auto">
              {sortedHoldings.length ? (
                sortedHoldings.map((holding) => {
                  const symbol = holding.symbol?.toUpperCase() || "Symbol";
                  const quantity = Number(holding.quantity ?? 0);
                  const busy = busySymbol === symbol;

                  return (
                    <div
                      className="flex items-center justify-between gap-4 border-b border-white/10 py-4 last:border-b-0"
                      key={holding.id}
                    >
                      <div className="min-w-0">
                        <p className="font-black">{symbol}</p>
                        <p className="truncate text-sm font-semibold text-zinc-500">
                          {holding.company_name || "No company name"}
                        </p>
                        <p className="mt-1 text-sm font-bold text-zinc-400">
                          {quantity.toLocaleString()} shares · {formatCurrency(getHoldingValue(holding))}
                        </p>
                      </div>
                      <button
                        className="shrink-0 rounded-[12px] bg-[#22c55e] px-4 py-3 text-sm font-black text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                        disabled={isPending}
                        onClick={() => {
                          clientOrderIdRef.current = crypto.randomUUID();
                          setConfirmation(holding);
                        }}
                        type="button"
                      >
                        {busy ? "Selling..." : "Sell entire position"}
                      </button>
                    </div>
                  );
                })
              ) : (
                <p className="rounded-[14px] border border-white/10 bg-black/20 px-4 py-3 text-sm font-bold text-zinc-300">
                  Bought stocks will appear here.
                </p>
              )}
            </div>

            {message ? (
              <p aria-live="polite" className="mt-4 rounded-[14px] border border-white/10 bg-black/20 px-4 py-3 text-sm font-bold text-zinc-200">
                {message}
              </p>
            ) : null}

            {confirmation ? (
              <div className="mt-5 rounded-[14px] border border-red-300/25 bg-red-300/10 p-4">
                <p className="font-black">Sell your entire {confirmation.symbol?.toUpperCase()} position?</p>
                <p className="mt-2 text-sm font-semibold leading-6 text-zinc-300">
                  This submits a simulated market sell for {Number(confirmation.quantity ?? 0).toLocaleString()} shares. The execution price can differ from the displayed estimate.
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button className="rounded-[12px] bg-white/6 px-4 py-3 text-sm font-black text-zinc-200" onClick={() => setConfirmation(null)} type="button">
                    Keep position
                  </button>
                  <button className="rounded-[12px] bg-red-300 px-4 py-3 text-sm font-black text-black disabled:opacity-60" disabled={isPending} onClick={() => cashOutAll(confirmation)} type="button">
                    {isPending ? "Selling..." : "Confirm full sale"}
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </>
  );
}
