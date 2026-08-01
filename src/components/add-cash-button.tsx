"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { useDialogAccessibility } from "@/components/use-dialog-accessibility";
import { trackProductEvent } from "@/lib/analytics/events";

const quickAmounts = [100, 250, 500, 1000];

function formatWholeCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 0,
    style: "currency",
  }).format(value);
}

export default function AddCashButton() {
  const router = useRouter();
  const [amount, setAmount] = useState("250");
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const requestIdRef = useRef(crypto.randomUUID());

  const amountNumber = useMemo(() => Number(amount), [amount]);
  const dialogRef = useDialogAccessibility({ isOpen, onClose: closeModal });

  function closeModal() {
    if (!isPending) {
      setIsOpen(false);
      setMessage("");
    }
  }

  function submitDeposit() {
    startTransition(async () => {
      setMessage("");

      try {
        const response = await fetch("/api/portfolio/deposit", {
          body: JSON.stringify({ amount: amountNumber, requestId: requestIdRef.current }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        });
        const data = (await response.json()) as { error?: string; message?: string };

        if (!response.ok) {
          setMessage(data.error ?? "Virtual cash could not be added. Try again.");
          return;
        }

        setMessage(data.message ?? "Virtual cash added.");
        requestIdRef.current = crypto.randomUUID();
        trackProductEvent("add_virtual_cash_completed", {
          amountBucket: amountNumber <= 250 ? "small" : amountNumber <= 1000 ? "standard" : "large",
        });
        router.refresh();

        window.setTimeout(() => {
          setIsOpen(false);
          setMessage("");
        }, 700);
      } catch {
        setMessage(
          "The request status could not be confirmed. Retry safely to retrieve the same contribution receipt."
        );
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
          src="/icons/stockzeo-pixel/action-add-cash.png"
          unoptimized
          width={48}
        />
        <span className="block text-xl font-black leading-none text-white">
          Add Virtual Cash
        </span>
      </button>

      {isOpen ? (
        <div
          aria-labelledby="add-virtual-cash-title"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
          onClick={closeModal}
          role="dialog"
        >
          <div
            className="w-full max-w-md rounded-[20px] border border-white/10 bg-[#10192d] p-5 text-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            ref={dialogRef as React.Ref<HTMLDivElement>}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-3xl font-black tracking-tight" id="add-virtual-cash-title">
                  Add virtual cash
                </h2>
                <p className="mt-1 text-sm font-bold text-zinc-400">Simulation balance only</p>
              </div>
              <button
                className="grid h-10 w-10 place-items-center rounded-full bg-white/6 text-lg font-black leading-none text-zinc-300 transition hover:bg-white/10 hover:text-white"
                onClick={closeModal}
                type="button"
                aria-label="Close add virtual cash dialog"
              >
                ×
              </button>
            </div>

            <div className="mt-6 grid grid-cols-4 gap-3">
              {quickAmounts.map((quickAmount) => (
                <button
                  className={`rounded-[12px] px-3 py-3 text-sm font-black transition ${
                    amountNumber === quickAmount
                      ? "bg-[#22c55e] text-black"
                      : "bg-white/6 text-zinc-300 hover:bg-white/10 hover:text-white"
                  }`}
                  key={quickAmount}
                  onClick={() => setAmount(String(quickAmount))}
                  type="button"
                >
                  {formatWholeCurrency(quickAmount)}
                </button>
              ))}
            </div>

            <label className="mt-6 block text-sm font-bold text-zinc-400">
              Virtual cash amount
            </label>
            <input
              className="mt-2 w-full rounded-[14px] border border-white/10 bg-black/20 px-4 py-3 text-2xl font-black outline-none transition focus:border-[#22c55e]"
              min="0"
              onChange={(event) => setAmount(event.target.value)}
              step="0.01"
              type="number"
              value={amount}
            />

            <p className="mt-3 text-sm font-semibold text-zinc-400">
              This increases paper-trading buying power. It is not a deposit and cannot be withdrawn as real money.
            </p>

            {message ? (
              <p className="mt-4 rounded-[14px] border border-white/10 bg-black/20 px-4 py-3 text-sm font-bold text-zinc-200">
                {message}
              </p>
            ) : null}

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                className="rounded-[14px] bg-white/6 px-4 py-3 text-sm font-black text-zinc-300 transition hover:bg-white/10 hover:text-white"
                onClick={closeModal}
                type="button"
              >
                Cancel
              </button>
              <button
                className="rounded-[14px] bg-[#22c55e] px-4 py-3 text-sm font-black text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isPending}
                onClick={submitDeposit}
                type="button"
              >
                {isPending ? "Adding..." : "Add Virtual Cash"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
