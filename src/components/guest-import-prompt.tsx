"use client";

import {
  clearGuestPortfolio,
  loadGuestPortfolio,
} from "@/lib/guest/storage";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

export default function GuestImportPrompt() {
  const [signedState, setSignedState] = useState("");
  const [tradeCount, setTradeCount] = useState(0);
  const [message, setMessage] = useState("");
  const [dismissed, setDismissed] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  useEffect(() => {
    loadGuestPortfolio()
      .then((stored) => {
        if (stored.signedState && stored.state.trades.length) {
          setSignedState(stored.signedState);
          setTradeCount(stored.state.trades.length);
        }
      })
      .catch(() => undefined);
  }, []);

  if (!signedState || dismissed) return null;

  function importPortfolio() {
    startTransition(async () => {
      setMessage("");

      try {
        const response = await fetch("/api/guest/import", {
          body: JSON.stringify({ signedState }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        });
        const data = (await response.json()) as { error?: string };

        if (!response.ok) {
          setMessage(data.error ?? "The guest portfolio could not be imported.");
          return;
        }

        await clearGuestPortfolio();
        setSignedState("");
        router.refresh();
      } catch {
        setMessage(
          "The import could not be confirmed. Your browser copy is still intact; retry safely."
        );
      }
    });
  }

  return (
    <section className="mt-6 rounded-2xl border border-[#22c55e]/25 bg-[#22c55e]/[0.08] p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-black text-[#22c55e]">Bring over your guest portfolio?</p>
          <p className="mt-1 text-sm font-semibold leading-6 text-zinc-400">
            StockZeo found {tradeCount} verified guest {tradeCount === 1 ? "trade" : "trades"} in this browser. Importing works only while this account is still empty.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            className="rounded-xl border border-white/15 px-4 py-2 text-sm font-black text-zinc-200"
            onClick={() => setDismissed(true)}
            type="button"
          >
            Not now
          </button>
          <button
            className="rounded-xl bg-[#22c55e] px-4 py-2 text-sm font-black text-black disabled:opacity-50"
            disabled={isPending}
            onClick={importPortfolio}
            type="button"
          >
            {isPending ? "Importing…" : "Import portfolio"}
          </button>
        </div>
      </div>
      {message ? (
        <p aria-live="polite" className="mt-3 text-sm font-bold text-amber-200">
          {message}
        </p>
      ) : null}
    </section>
  );
}
