import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const SYMBOL = "NVDA";
const TIME_ZONE = "America/New_York";
const YAHOO_CHART_URL = `https://query1.finance.yahoo.com/v8/finance/chart/${SYMBOL}`;
const OUTPUT_DIRECTORY = path.join(process.cwd(), "src/lib/guest/generated");
const MARKET_OUTPUT = path.join(OUTPUT_DIRECTORY, "nvda-market-data.ts");
const SNAPSHOT_OUTPUT = path.join(OUTPUT_DIRECTORY, "nvda-demo-snapshot.ts");
const PRICE_PRECISION = 6;
const MINUTE_CHUNK_DAYS = 7;

const asOf = readAsOfDate(process.argv.slice(2));
const hourlyStart = shiftIsoDate(asOf, { months: -3 });
const minuteStart = shiftIsoDate(asOf, { days: -30 });
const endExclusive = shiftIsoDate(asOf, { days: 1 });

const [hourlyResponses, minuteResponses] = await Promise.all([
  fetchRangeInChunks("60m", hourlyStart, endExclusive, 90),
  fetchRangeInChunks("1m", minuteStart, endExclusive, MINUTE_CHUNK_DAYS, {
    minimumStartEpoch: Math.floor(Date.now() / 1000) - 30 * 86_400 + 300,
  }),
]);

const hourlyBars = validateBars(
  deduplicateBars(hourlyResponses.flatMap(parseYahooBars)),
  "hourly"
);
const minuteBars = validateBars(
  deduplicateBars(minuteResponses.flatMap(parseYahooBars)),
  "minute"
);

assertCoverage(hourlyBars, hourlyStart, asOf, 40, "hourly");
assertCoverage(minuteBars, minuteStart, asOf, 10, "minute");

const purchaseBar = hourlyBars[0];
const latestBar = minuteBars.at(-1) ?? hourlyBars.at(-1);
if (!purchaseBar || !latestBar) throw new Error("Yahoo returned no usable NVDA bars.");

const dailyCloses = buildDailyCloses(hourlyBars, minuteBars);
const payload = { hourlyBars, minuteBars };
const checksum = createHash("sha256")
  .update(JSON.stringify(payload))
  .digest("hex");
const acquiredAt = new Date().toISOString();

await mkdir(OUTPUT_DIRECTORY, { recursive: true });
await Promise.all([
  writeFile(
    MARKET_OUTPUT,
    renderMarketModule({
      acquiredAt,
      asOf,
      checksum,
      hourlyBars,
      hourlyStart,
      minuteBars,
      minuteStart,
    }),
    "utf8"
  ),
  writeFile(
    SNAPSHOT_OUTPUT,
    renderSnapshotModule({
      acquiredAt,
      asOf,
      checksum,
      dailyCloses,
      latestBar,
      purchaseBar,
    }),
    "utf8"
  ),
]);

console.log(
  JSON.stringify(
    {
      acquiredAt,
      asOf,
      checksum,
      hourly: summarize(hourlyBars),
      minute: summarize(minuteBars),
      outputs: [
        path.relative(process.cwd(), MARKET_OUTPUT),
        path.relative(process.cwd(), SNAPSHOT_OUTPUT),
      ],
    },
    null,
    2
  )
);

function readAsOfDate(args) {
  const index = args.indexOf("--as-of");
  const value = index >= 0 ? args[index + 1] : easternDate(Date.now());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? "")) {
    throw new Error("Use --as-of YYYY-MM-DD.");
  }
  return value;
}

async function fetchRangeInChunks(
  interval,
  startDate,
  endDate,
  chunkDays,
  { minimumStartEpoch = 0 } = {}
) {
  const responses = [];
  let cursor = startDate;

  while (cursor < endDate) {
    const next = minIsoDate(shiftIsoDate(cursor, { days: chunkDays }), endDate);
    responses.push(
      await fetchYahooChart(interval, cursor, next, { minimumStartEpoch })
    );
    cursor = next;
  }

  return responses;
}

async function fetchYahooChart(
  interval,
  startDate,
  endDate,
  { minimumStartEpoch = 0 } = {}
) {
  const url = new URL(YAHOO_CHART_URL);
  url.searchParams.set(
    "period1",
    String(Math.max(easternMidnightEpoch(startDate), minimumStartEpoch))
  );
  url.searchParams.set("period2", String(easternMidnightEpoch(endDate)));
  url.searchParams.set("interval", interval);
  url.searchParams.set("includePrePost", "false");
  url.searchParams.set("events", "div,splits");

  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    try {
      const response = await fetch(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": "StockZeo static demo data importer",
        },
        signal: controller.signal,
      });
      const body = await response.json();
      const chartError = body?.chart?.error;

      if (!response.ok || chartError) {
        throw new Error(
          `Yahoo ${interval} request ${startDate}..${endDate} failed (${response.status}): ${chartError?.description ?? "unknown error"}`
        );
      }

      const result = body?.chart?.result?.[0];
      if (!result || String(result.meta?.symbol).toUpperCase() !== SYMBOL) {
        throw new Error(`Yahoo did not return the expected ${SYMBOL} series.`);
      }
      return result;
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 500));
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError;
}

function parseYahooBars(result) {
  const timestamps = result.timestamp ?? [];
  const quote = result.indicators?.quote?.[0] ?? {};
  const bars = [];

  for (let index = 0; index < timestamps.length; index += 1) {
    const sourceValues = [
      timestamps[index],
      quote.open?.[index],
      quote.high?.[index],
      quote.low?.[index],
      quote.close?.[index],
      quote.volume?.[index],
    ];

    if (
      !sourceValues.every(
        (value) => typeof value === "number" && Number.isFinite(value)
      )
    ) {
      continue;
    }

    const [timestamp, open, high, low, close, volume] = sourceValues;
    if (!isRegularSessionMinute(timestamp * 1000)) continue;

    bars.push([
      timestamp * 1000,
      round(open),
      round(high),
      round(low),
      round(close),
      Math.max(0, Math.round(volume)),
    ]);
  }

  return bars;
}

function deduplicateBars(bars) {
  return [...new Map(bars.map((bar) => [bar[0], bar])).values()].sort(
    (left, right) => left[0] - right[0]
  );
}

function validateBars(bars, label) {
  if (!bars.length) throw new Error(`The ${label} series is empty.`);

  for (let index = 0; index < bars.length; index += 1) {
    const [timestamp, open, high, low, close, volume] = bars[index];
    if (
      !Number.isInteger(timestamp) ||
      timestamp <= 0 ||
      open <= 0 ||
      high < Math.max(open, close) ||
      low > Math.min(open, close) ||
      low <= 0 ||
      !Number.isInteger(volume) ||
      volume < 0
    ) {
      throw new Error(
        `Invalid ${label} OHLCV bar at index ${index}: ${JSON.stringify(bars[index])}`
      );
    }
    if (index > 0 && timestamp <= bars[index - 1][0]) {
      throw new Error(`The ${label} timestamps are not strictly increasing.`);
    }
  }

  return bars;
}

function assertCoverage(bars, requestedStart, requestedEnd, minimumDays, label) {
  const dates = new Set(bars.map((bar) => easternDate(bar[0])));
  if (dates.size < minimumDays) {
    throw new Error(
      `The ${label} series has only ${dates.size} trading days for ${requestedStart}..${requestedEnd}.`
    );
  }
}

function buildDailyCloses(hourlyBars, minuteBars) {
  const closes = new Map();
  for (const bar of [...hourlyBars, ...minuteBars]) {
    closes.set(easternDate(bar[0]), bar[4]);
  }
  return [...closes.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, close]) => [date, close]);
}

function renderMarketModule(data) {
  return `// Generated by scripts/refresh-guest-nvda-data.mjs. Do not edit by hand.\n` +
    `// Yahoo Finance historical chart data; see docs/legal/THIRD_PARTY_NOTICES.md.\n\n` +
    `export type NvdaMarketBar = readonly [\n` +
    `  timestamp: number,\n  open: number,\n  high: number,\n  low: number,\n  close: number,\n  volume: number,\n];\n\n` +
    `export const NVDA_MARKET_DATA_METADATA = ${JSON.stringify(
      {
        acquiredAt: data.acquiredAt,
        asOf: data.asOf,
        checksumSha256: data.checksum,
        hourly: {
          interval: "60m",
          requestedStart: data.hourlyStart,
          points: data.hourlyBars.length,
        },
        minute: {
          interval: "1m",
          requestedStart: data.minuteStart,
          points: data.minuteBars.length,
        },
        source: "Yahoo Finance chart API",
        symbol: SYMBOL,
        timeZone: TIME_ZONE,
      },
      null,
      2
    )} as const;\n\n` +
    `export const NVDA_HOURLY_BARS: readonly NvdaMarketBar[] = ${renderBars(data.hourlyBars)};\n\n` +
    `export const NVDA_MINUTE_BARS: readonly NvdaMarketBar[] = ${renderBars(data.minuteBars)};\n`;
}

function renderSnapshotModule(data) {
  return `// Generated by scripts/refresh-guest-nvda-data.mjs. Do not edit by hand.\n` +
    `// Derived only from the bundled Yahoo Finance NVDA snapshot.\n\n` +
    `export const NVDA_DEMO_SNAPSHOT = ${JSON.stringify(
      {
        acquiredAt: data.acquiredAt,
        asOf: data.asOf,
        checksumSha256: data.checksum,
        dailyCloses: data.dailyCloses,
        latestAt: new Date(data.latestBar[0]).toISOString(),
        latestPrice: data.latestBar[4],
        purchaseAt: new Date(data.purchaseBar[0]).toISOString(),
        purchasePrice: data.purchaseBar[1],
        source: "Yahoo Finance chart API",
        symbol: SYMBOL,
      },
      null,
      2
    )} as const;\n`;
}

function renderBars(bars) {
  return `[\n${bars.map((bar) => `  [${bar.join(",")}],`).join("\n")}\n]`;
}

function summarize(bars) {
  return {
    first: new Date(bars[0][0]).toISOString(),
    last: new Date(bars.at(-1)[0]).toISOString(),
    points: bars.length,
    tradingDays: new Set(bars.map((bar) => easternDate(bar[0]))).size,
  };
}

function isRegularSessionMinute(timestamp) {
  const parts = easternParts(timestamp);
  const minuteOfDay = parts.hour * 60 + parts.minute;
  return minuteOfDay >= 9 * 60 + 30 && minuteOfDay < 16 * 60;
}

function easternDate(timestamp) {
  const parts = easternParts(timestamp);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

function easternParts(timestamp) {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    month: "2-digit",
    timeZone: TIME_ZONE,
    year: "numeric",
  }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(
    parts.filter((part) => part.type !== "literal").map((part) => [part.type, Number(part.value)])
  );
  return values;
}

function easternMidnightEpoch(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const noonUtc = Date.UTC(year, month - 1, day, 12);
  const local = easternParts(noonUtc);
  const offset =
    Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute) - noonUtc;
  return Math.floor((Date.UTC(year, month - 1, day) - offset) / 1000);
}

function shiftIsoDate(isoDate, { days = 0, months = 0 }) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + months, day + days));
  return date.toISOString().slice(0, 10);
}

function minIsoDate(left, right) {
  return left < right ? left : right;
}

function round(value) {
  return Number(value.toFixed(PRICE_PRECISION));
}

function pad(value) {
  return String(value).padStart(2, "0");
}
