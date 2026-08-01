import assert from "node:assert/strict";
import test from "node:test";
import {
  getCompetitionWindow,
  getLatestRegularMarketTimestamp,
  getMarketClosureNotice,
  getMarketSessionStatus,
} from "../src/lib/market/market-session.ts";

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

test("explains omitted weekend and holiday portions in a visible chart window", () => {
  const notice = getMarketClosureNotice(
    Date.parse("2026-05-22T12:00:00Z"),
    Date.parse("2026-05-26T14:00:00Z")
  );

  assert.equal(
    notice,
    "Markets are closed during weekends and Memorial Day. Closed periods are omitted from this chart."
  );
});

test("ends daily competition rounds at an early market close", () => {
  const window = getCompetitionWindow(
    "daily",
    Date.parse("2026-11-27T16:00:00Z")
  );

  assert.equal(window.startsAt, "2026-11-27T14:30:00.000Z");
  assert.equal(window.endsAt, "2026-11-27T18:00:00.000Z");
  assert.deepEqual(getMarketSessionStatus(Date.parse("2026-11-27T19:00:00Z")), {
    closedReason: "after-hours",
    holidayName: null,
    isOpen: false,
  });
});

test("creates the next daily round after the deadline and the month round over month end", () => {
  const nextDaily = getCompetitionWindow(
    "daily",
    Date.parse("2026-11-27T18:05:00Z")
  );
  const nextMonth = getCompetitionWindow(
    "monthly",
    Date.parse("2026-05-29T20:05:00Z")
  );

  assert.equal(nextDaily.startsAt, "2026-11-30T14:30:00.000Z");
  assert.equal(nextMonth.startsAt, "2026-06-01T13:30:00.000Z");
  assert.equal(nextMonth.endsAt, "2026-06-30T20:00:00.000Z");
});
