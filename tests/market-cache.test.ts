import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  persistStoredCandleCoverage,
  persistStoredCandles,
  readMarketCache,
  readStoredCandleCoverage,
  readStoredCandles,
  resetMarketCacheForTests,
  setMarketStorageClientForTests,
} from "../src/lib/market/cache.ts";
import { readThroughStoredCandleRange } from "../src/lib/market/candle-store.ts";

type CacheRow = {
  cache_key: string;
  expires_at: string;
  refreshing_until?: string | null;
  stale_until: string;
  updated_at?: string;
  value?: unknown;
};

type CandleRow = {
  captured_at: string;
  close: number;
  high: number;
  interval: string;
  low: number;
  open: number;
  symbol: string;
  volume: number;
};

type CoverageRow = {
  covered_from: string;
  covered_to: string;
  interval: string;
  symbol: string;
};

class FakeMarketStorage {
  cacheRows = new Map<string, CacheRow>();
  candleRows = new Map<string, CandleRow>();
  coverageRows = new Map<string, CoverageRow>();
  claims = 0;

  from(table: string) {
    return new FakeTable(this, table);
  }

  async rpc(name: string, args: Record<string, string | number>) {
    if (name === "claim_market_data_cache_refresh") {
      this.claims += 1;
      const key = String(args.p_cache_key);
      const current = this.cacheRows.get(key);
      const now = Date.now();
      const lockUntil = new Date(
        now + Number(args.p_lock_seconds) * 1000
      ).toISOString();
      const mayClaim =
        !current ||
        (Date.parse(current.expires_at) <= now &&
          Date.parse(current.refreshing_until ?? "1970-01-01") <= now);

      if (mayClaim) {
        this.cacheRows.set(key, {
          cache_key: key,
          expires_at: current?.expires_at ?? "1970-01-01T00:00:00.000Z",
          refreshing_until: lockUntil,
          stale_until: current?.stale_until ?? "1970-01-01T00:00:00.000Z",
          value: current?.value,
        });
      }

      return { data: mayClaim, error: null };
    }

    if (name === "record_market_candle_coverage") {
      const symbol = String(args.p_symbol);
      const interval = String(args.p_interval);
      const key = `${symbol}:${interval}`;
      const existing = this.coverageRows.get(key);
      const coveredFrom = String(args.p_covered_from);
      const coveredTo = String(args.p_covered_to);

      this.coverageRows.set(key, {
        covered_from:
          existing && existing.covered_from < coveredFrom
            ? existing.covered_from
            : coveredFrom,
        covered_to:
          existing && existing.covered_to > coveredTo
            ? existing.covered_to
            : coveredTo,
        interval,
        symbol,
      });

      return { data: null, error: null };
    }

    return { data: null, error: new Error(`Unknown RPC ${name}`) };
  }
}

class FakeTable {
  private filters = new Map<string, string>();
  private fromDate?: string;
  private storage: FakeMarketStorage;
  private table: string;
  private toDate?: string;

  constructor(storage: FakeMarketStorage, table: string) {
    this.storage = storage;
    this.table = table;
  }

  select() {
    return this;
  }

  eq(column: string, value: string) {
    this.filters.set(column, value);
    return this;
  }

  gte(_column: string, value: string) {
    this.fromDate = value;
    return this;
  }

  lt(_column: string, value: string) {
    this.toDate = value;
    return this;
  }

  async maybeSingle() {
    if (this.table === "market_data_cache") {
      return {
        data: this.storage.cacheRows.get(this.filters.get("cache_key") ?? "") ?? null,
        error: null,
      };
    }

    return {
      data:
        this.storage.coverageRows.get(
          `${this.filters.get("symbol")}:${this.filters.get("interval")}`
        ) ?? null,
      error: null,
    };
  }

  async order() {
    const symbol = this.filters.get("symbol");
    const interval = this.filters.get("interval");
    const rows = Array.from(this.storage.candleRows.values())
      .filter(
        (row) =>
          row.symbol === symbol &&
          row.interval === interval &&
          (!this.fromDate || row.captured_at >= this.fromDate) &&
          (!this.toDate || row.captured_at < this.toDate)
      )
      .sort((left, right) => left.captured_at.localeCompare(right.captured_at));

    return { data: rows, error: null };
  }

  async upsert(value: CacheRow | CandleRow[]) {
    if (this.table === "market_data_cache") {
      const row = value as CacheRow;
      this.storage.cacheRows.set(row.cache_key, row);
      return { error: null };
    }

    for (const row of value as CandleRow[]) {
      this.storage.candleRows.set(
        `${row.symbol}:${row.interval}:${row.captured_at}`,
        row
      );
    }

    return { error: null };
  }
}

function useStorage(storage: FakeMarketStorage) {
  setMarketStorageClientForTests(
    storage as unknown as Parameters<typeof setMarketStorageClientForTests>[0]
  );
}

test.afterEach(() => {
  resetMarketCacheForTests();
});

test("coalesces concurrent requests for a cache key", async () => {
  let providerCalls = 0;
  const load = async () => {
    providerCalls += 1;
    return { price: 100 };
  };

  const values = await Promise.all(
    Array.from({ length: 6 }, () =>
      readMarketCache({
        key: "quote:AAPL",
        load,
        staleMs: 60_000,
        ttlMs: 60_000,
      })
    )
  );

  assert.equal(providerCalls, 1);
  assert.deepEqual(values, Array(6).fill({ price: 100 }));
});

test("persists a provider value and reuses it after process memory is cleared", async () => {
  const storage = new FakeMarketStorage();
  useStorage(storage);
  let providerCalls = 0;

  const first = await readMarketCache({
    key: "quote:MSFT",
    load: async () => {
      providerCalls += 1;
      return { price: 410 };
    },
    staleMs: 120_000,
    ttlMs: 60_000,
  });

  useStorage(storage);
  const second = await readMarketCache({
    key: "quote:MSFT",
    load: async () => {
      providerCalls += 1;
      return { price: 999 };
    },
    staleMs: 120_000,
    ttlMs: 60_000,
  });

  assert.deepEqual(first, { price: 410 });
  assert.deepEqual(second, { price: 410 });
  assert.equal(providerCalls, 1);
  assert.equal(storage.claims, 1);
});

test("serves stale shared data while another server holds the refresh claim", async () => {
  const storage = new FakeMarketStorage();
  const now = Date.now();
  storage.cacheRows.set("daily:movers", {
    cache_key: "daily:movers",
    expires_at: new Date(now - 1000).toISOString(),
    refreshing_until: new Date(now + 30_000).toISOString(),
    stale_until: new Date(now + 60_000).toISOString(),
    value: { symbols: ["AAPL"] },
  });
  useStorage(storage);
  let providerCalls = 0;

  const value = await readMarketCache({
    key: "daily:movers",
    load: async () => {
      providerCalls += 1;
      return { symbols: ["SHOULD_NOT_LOAD"] };
    },
    staleMs: 60_000,
    ttlMs: 60_000,
  });

  assert.deepEqual(value, { symbols: ["AAPL"] });
  assert.equal(providerCalls, 0);
  assert.equal(storage.claims, 1);
});

test("stores candle bars once and merges requested coverage", async () => {
  const storage = new FakeMarketStorage();
  useStorage(storage);
  const hour = 60 * 60;

  await persistStoredCandles({
    candles: [
      { close: 101, high: 102, low: 99, open: 100, time: hour, volume: 10 },
      { close: 103, high: 104, low: 101, open: 101, time: hour * 2, volume: 12 },
    ],
    interval: "1h",
    symbol: "AAPL",
  });
  await persistStoredCandleCoverage({
    from: hour,
    interval: "1h",
    symbol: "AAPL",
    to: hour * 3,
  });
  await persistStoredCandleCoverage({
    from: 0,
    interval: "1h",
    symbol: "AAPL",
    to: hour * 2,
  });

  const candles = await readStoredCandles({
    from: 0,
    interval: "1h",
    symbol: "AAPL",
    to: hour * 3,
  });
  const coverage = await readStoredCandleCoverage({
    interval: "1h",
    symbol: "AAPL",
  });

  assert.deepEqual(candles?.map((candle) => candle.close), [101, 103]);
  assert.deepEqual(coverage, { from: 0, to: hour * 3 });
});

test("serves a fully stored candle range without requesting a provider refill", async () => {
  const storage = new FakeMarketStorage();
  useStorage(storage);
  const hour = 60 * 60;
  let refillCalls = 0;

  await persistStoredCandles({
    candles: [
      { close: 101, high: 102, low: 99, open: 100, time: hour, volume: 10 },
      { close: 103, high: 104, low: 101, open: 101, time: hour * 2, volume: 12 },
    ],
    interval: "1h",
    symbol: "AAPL",
  });
  await persistStoredCandleCoverage({
    from: 0,
    interval: "1h",
    symbol: "AAPL",
    to: hour * 3,
  });

  const candles = await readThroughStoredCandleRange({
    fetchMissing: async () => {
      refillCalls += 1;
      return [];
    },
    from: 0,
    interval: "1h",
    symbol: "AAPL",
    to: hour * 3,
  });

  assert.deepEqual(candles?.map((candle) => candle.close), [101, 103]);
  assert.equal(refillCalls, 0);
});

test("requests only an uncovered candle tail and saves it for later users", async () => {
  const storage = new FakeMarketStorage();
  useStorage(storage);
  const hour = 60 * 60;
  const requestedRanges: Array<{ from: number; to: number }> = [];

  await persistStoredCandles({
    candles: [
      { close: 100, high: 101, low: 99, open: 100, time: hour, volume: 10 },
    ],
    interval: "1h",
    symbol: "MSFT",
  });
  await persistStoredCandleCoverage({
    from: 0,
    interval: "1h",
    symbol: "MSFT",
    to: hour * 2,
  });

  const first = await readThroughStoredCandleRange({
    fetchMissing: async (range) => {
      requestedRanges.push(range);
      return [
        { close: 102, high: 103, low: 101, open: 101, time: hour * 2, volume: 14 },
        { close: 104, high: 105, low: 103, open: 103, time: hour * 3, volume: 16 },
      ];
    },
    from: 0,
    interval: "1h",
    symbol: "MSFT",
    to: hour * 4,
  });
  const second = await readThroughStoredCandleRange({
    fetchMissing: async (range) => {
      requestedRanges.push(range);
      return [];
    },
    from: 0,
    interval: "1h",
    symbol: "MSFT",
    to: hour * 4,
  });

  assert.deepEqual(requestedRanges, [{ from: hour * 2, to: hour * 4 }]);
  assert.deepEqual(first?.map((candle) => candle.close), [100, 102, 104]);
  assert.deepEqual(second?.map((candle) => candle.close), [100, 102, 104]);
});

test("does not mark a provider failure as stored candle coverage", async () => {
  const storage = new FakeMarketStorage();
  useStorage(storage);
  const hour = 60 * 60;

  const candles = await readThroughStoredCandleRange({
    fetchMissing: async () => {
      throw new Error("provider unavailable");
    },
    from: 0,
    interval: "1h",
    symbol: "NVDA",
    to: hour * 2,
  });
  const coverage = await readStoredCandleCoverage({
    interval: "1h",
    symbol: "NVDA",
  });

  assert.deepEqual(candles, []);
  assert.equal(coverage, undefined);
});

test("market storage migration restricts shared price data to the service role", async () => {
  const sql = await readFile(
    new URL("../supabase/migrations/20260526000000_market_data_cache.sql", import.meta.url),
    "utf8"
  );

  for (const table of [
    "market_data_cache",
    "market_price_candles",
    "market_candle_coverage",
  ]) {
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`));
    assert.match(sql, new RegExp(`revoke all on public\\.${table} from anon, authenticated`));
    assert.match(sql, new RegExp(`grant all on public\\.${table} to service_role`));
  }
});
