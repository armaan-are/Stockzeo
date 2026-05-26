import assert from "node:assert/strict";
import test from "node:test";
import {
  getLatestRegularMarketTimestamp,
  getMarketClosureNotice,
  getMarketSessionStatus,
} from "../lib/market/market-session.ts";

test("identifies a market holiday during regular trading hours", () => {
  const status = getMarketSessionStatus(Date.parse("2026-05-25T14:00:00Z"));

  assert.deepEqual(status, {
    closedReason: "holiday",
    holidayName: "Memorial Day",
    isOpen: false,
  });
});

test("uses the prior trading close before open after a holiday", () => {
  const afterHolidayBeforeOpen = Date.parse("2026-05-26T04:56:00Z") / 1000;
  const priorTradingClose = Date.parse("2026-05-22T20:00:00Z") / 1000;

  assert.equal(
    getLatestRegularMarketTimestamp(afterHolidayBeforeOpen),
    priorTradingClose
  );
});

test("does not truncate market data while the regular session is open", () => {
  const duringSession = Date.parse("2026-05-27T15:15:00Z") / 1000;

  assert.equal(getLatestRegularMarketTimestamp(duringSession), duringSession);
});

test("explains weekend and holiday flat portions in a visible chart window", () => {
  const notice = getMarketClosureNotice(
    Date.parse("2026-05-22T12:00:00Z"),
    Date.parse("2026-05-26T14:00:00Z")
  );

  assert.equal(
    notice,
    "Markets are closed during weekends and Memorial Day. Closed periods are shown as a flat line."
  );
});
