"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const acknowledgementKey = "stockzeo-cookie-notice-2026-08-01";

export default function CookieDisclaimer() {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setIsVisible(window.localStorage.getItem(acknowledgementKey) !== "accepted");
      } catch {
        setIsVisible(true);
      }
    });

    return () => window.clearTimeout(timer);
  }, []);

  function dismiss() {
    try {
      window.localStorage.setItem(acknowledgementKey, "accepted");
    } catch {
      // The notice can still be dismissed for this page view when storage is blocked.
    }
    setIsVisible(false);
  }

  if (!isVisible) return null;

  return (
    <aside
      aria-label="Cookie and browser storage notice"
      className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[70] mx-auto max-w-2xl border border-[#22c55e]/25 bg-[#101B2D]/98 p-4 text-white shadow-[0_24px_80px_rgba(0,0,0,0.55)] backdrop-blur lg:bottom-5 lg:flex lg:items-center lg:gap-5"
      role="region"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-extrabold">Cookie and local storage notice</p>
        <p className="mt-1 text-xs font-semibold leading-5 text-white/62">
          StockZeo uses essential cookies and browser storage for authentication,
          request security, preferences, and saving guest portfolio progress on
          this device.
        </p>
      </div>
      <div className="mt-3 flex shrink-0 items-center gap-3 lg:mt-0">
        <Link
          className="text-xs font-extrabold text-white/70 transition hover:text-white"
          href="/privacy"
        >
          Privacy
        </Link>
        <button
          className="rounded-full bg-[#22c55e] px-4 py-2 text-xs font-black text-[#07101F] transition hover:brightness-110"
          onClick={dismiss}
          type="button"
        >
          Got it
        </button>
      </div>
    </aside>
  );
}
