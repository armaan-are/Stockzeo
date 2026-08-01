import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import {
  NVDA_HOURLY_BARS,
  NVDA_MARKET_DATA_METADATA,
  NVDA_MINUTE_BARS,
  type NvdaMarketBar,
} from "../src/lib/guest/generated/nvda-market-data.ts";
import { NVDA_DEMO_SNAPSHOT } from "../src/lib/guest/generated/nvda-demo-snapshot.ts";
import { getNvdaDemoChartPoints } from "../src/lib/guest/nvda-demo-market.ts";

test("bundled NVDA data has the requested Yahoo coverage and resolution", () => {
  assert.equal(NVDA_MARKET_DATA_METADATA.source, "Yahoo Finance chart API");
  assert.equal(NVDA_MARKET_DATA_METADATA.symbol, "NVDA");
  assert.equal(NVDA_MARKET_DATA_METADATA.asOf, "2026-08-01");
  assert.equal(NVDA_MARKET_DATA_METADATA.hourly.requestedStart, "2026-05-01");
  assert.equal(NVDA_MARKET_DATA_METADATA.minute.requestedStart, "2026-07-02");
  assert.equal(NVDA_HOURLY_BARS.length, 441);
  assert.equal(NVDA_MINUTE_BARS.length, 8188);
  assert.equal(new Date(NVDA_HOURLY_BARS[0][0]).toISOString(), "2026-05-01T13:30:00.000Z");
  assert.equal(new Date(NVDA_HOURLY_BARS.at(-1)![0]).toISOString(), "2026-07-31T19:30:00.000Z");
  assert.equal(new Date(NVDA_MINUTE_BARS[0][0]).toISOString(), "2026-07-02T13:30:00.000Z");
  assert.equal(new Date(NVDA_MINUTE_BARS.at(-1)![0]).toISOString(), "2026-07-31T19:59:00.000Z");
});

test("bundled NVDA bars are ordered, regular-session OHLCV records", () => {
  validateBars(NVDA_HOURLY_BARS, 60 * 60 * 1000);
  validateBars(NVDA_MINUTE_BARS, 60 * 1000);

  const minuteSessionCounts = countTradingDates(NVDA_MINUTE_BARS);
  assert.equal(minuteSessionCounts.size, 21);
  assert.ok([...minuteSessionCounts.values()].every((count) => count >= 389 && count <= 390));
});

test("bundled NVDA checksum and portfolio seed share one immutable source", () => {
  const checksum = createHash("sha256")
    .update(JSON.stringify({ hourlyBars: NVDA_HOURLY_BARS, minuteBars: NVDA_MINUTE_BARS }))
    .digest("hex");

  assert.equal(checksum, NVDA_MARKET_DATA_METADATA.checksumSha256);
  assert.equal(checksum, NVDA_DEMO_SNAPSHOT.checksumSha256);
  assert.equal(NVDA_DEMO_SNAPSHOT.purchaseAt, "2026-05-01T13:30:00.000Z");
  assert.equal(NVDA_DEMO_SNAPSHOT.latestAt, "2026-07-31T19:59:00.000Z");
  assert.equal(NVDA_DEMO_SNAPSHOT.dailyCloses.length, 63);
});

test("guest chart uses minute data for one month and hourly data for three months", () => {
  assert.equal(getNvdaDemoChartPoints("1m").length, 8188);
  assert.equal(getNvdaDemoChartPoints("3m").length, 441);
  assert.equal(getNvdaDemoChartPoints("1d").length, 390);
  assert.equal(getNvdaDemoChartPoints("custom", "2026-07-30", "2026-07-31").length, 780);
});

function validateBars(bars: readonly NvdaMarketBar[], interval: number) {
  for (let index = 0; index < bars.length; index += 1) {
    const [timestamp, open, high, low, close, volume] = bars[index];
    assert.ok(open > 0 && low > 0);
    assert.ok(high >= Math.max(open, close));
    assert.ok(low <= Math.min(open, close));
    assert.ok(Number.isInteger(volume) && volume >= 0);
    assertRegularSession(timestamp);

    if (index > 0) {
      assert.ok(timestamp > bars[index - 1][0]);
      if (easternDate(timestamp) === easternDate(bars[index - 1][0])) {
        assert.ok(timestamp - bars[index - 1][0] >= interval);
      }
    }
  }
}

function countTradingDates(bars: readonly NvdaMarketBar[]) {
  const counts = new Map<string, number>();
  for (const bar of bars) {
    const date = easternDate(bar[0]);
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  return counts;
}

function assertRegularSession(timestamp: number) {
  const parts = easternParts(timestamp);
  const minute = parts.hour * 60 + parts.minute;
  assert.ok(minute >= 9 * 60 + 30 && minute < 16 * 60);
}

function easternDate(timestamp: number) {
  const parts = easternParts(timestamp);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function easternParts(timestamp: number) {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      minute: "2-digit",
      month: "2-digit",
      timeZone: "America/New_York",
      year: "numeric",
    })
      .formatToParts(new Date(timestamp))
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)])
  ) as Record<"day" | "hour" | "minute" | "month" | "year", number>;
}
