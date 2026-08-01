"use client";

import { track } from "@vercel/analytics";

type EventProperties = Record<string, boolean | number | string>;

/** Tracks product behavior without sending names, emails, symbols, or IDs. */
export function trackProductEvent(
  name:
    | "add_virtual_cash_completed"
    | "first_trade_cta_clicked"
    | "onboarding_completed"
    | "onboarding_started"
    | "signup_cta_clicked"
    | "stock_search_completed"
    | "trade_completed"
    | "trade_failed",
  properties?: EventProperties
) {
  if (typeof window === "undefined") return;

  try {
    track(name, properties);
  } catch {
    // Analytics must never interrupt a product action.
  }
}
