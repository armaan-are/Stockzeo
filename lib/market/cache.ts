import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type CacheEntry<T> = {
  expiresAt: number;
  pending?: Promise<T>;
  staleUntil: number;
  value?: T;
};

type StoredCacheEntry<T> = {
  expires_at: string | null;
  stale_until: string | null;
  value: T | null;
};

export type StoredMarketCandle = {
  close: number;
  high: number;
  low: number;
  open: number;
  time: number;
  volume: number;
};

export type StoredCandleCoverage = {
  from: number;
  to: number;
};

const marketCache = new Map<string, CacheEntry<unknown>>();
const REFRESH_LOCK_MS = 15 * 1000;
const REFRESH_WAIT_MS = 250;
const REFRESH_WAIT_ATTEMPTS = 60;
let marketStorageClient: SupabaseClient | null | undefined;
let loggedStorageError = false;

function getMarketStorageClient() {
  if (marketStorageClient !== undefined) {
    return marketStorageClient;
  }

  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!rawUrl || !serviceRoleKey) {
    marketStorageClient = null;
    return marketStorageClient;
  }

  marketStorageClient = createClient(new URL(rawUrl).origin, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return marketStorageClient;
}

function rememberValue<T>(key: string, row: StoredCacheEntry<T>) {
  if (row.value === null) {
    return null;
  }

  const value = row.value;

  marketCache.set(key, {
    expiresAt: new Date(row.expires_at ?? 0).getTime(),
    staleUntil: new Date(row.stale_until ?? 0).getTime(),
    value,
  });

  return {
    expiresAt: new Date(row.expires_at ?? 0).getTime(),
    staleUntil: new Date(row.stale_until ?? 0).getTime(),
    value,
  };
}

function reportStorageError(error: unknown) {
  if (!loggedStorageError) {
    console.warn(
      "[market-cache] Durable storage unavailable. Run the market cache migration and configure SUPABASE_SERVICE_ROLE_KEY.",
      error
    );
    loggedStorageError = true;
  }
}

export async function readStoredCandles({
  from,
  interval,
  symbol,
  to,
}: {
  from: number;
  interval: string;
  symbol: string;
  to: number;
}) {
  const client = getMarketStorageClient();

  if (!client) {
    return null;
  }

  const { data, error } = await client
    .from("market_price_candles")
    .select("captured_at,open,high,low,close,volume")
    .eq("symbol", symbol)
    .eq("interval", interval)
    .gte("captured_at", new Date(from * 1000).toISOString())
    .lt("captured_at", new Date(to * 1000).toISOString())
    .order("captured_at", { ascending: true });

  if (error) {
    reportStorageError(error);
    return null;
  }

  return (data ?? []).map((row) => ({
    close: Number(row.close),
    high: Number(row.high),
    low: Number(row.low),
    open: Number(row.open),
    time: Math.floor(new Date(row.captured_at).getTime() / 1000),
    volume: Number(row.volume),
  })) satisfies StoredMarketCandle[];
}

export async function persistStoredCandles({
  candles,
  interval,
  symbol,
}: {
  candles: StoredMarketCandle[];
  interval: string;
  symbol: string;
}) {
  const client = getMarketStorageClient();

  if (!client || !candles.length) {
    return;
  }

  const { error } = await client.from("market_price_candles").upsert(
    candles.map((candle) => ({
      captured_at: new Date(candle.time * 1000).toISOString(),
      close: candle.close,
      high: candle.high,
      interval,
      low: candle.low,
      open: candle.open,
      symbol,
      volume: candle.volume,
    })),
    { onConflict: "symbol,interval,captured_at" }
  );

  if (error) {
    reportStorageError(error);
  }
}

export async function readStoredCandleCoverage({
  interval,
  symbol,
}: {
  interval: string;
  symbol: string;
}) {
  const client = getMarketStorageClient();

  if (!client) {
    return null;
  }

  const { data, error } = await client
    .from("market_candle_coverage")
    .select("covered_from,covered_to")
    .eq("symbol", symbol)
    .eq("interval", interval)
    .maybeSingle();

  if (error) {
    reportStorageError(error);
    return null;
  }

  if (!data) {
    return undefined;
  }

  return {
    from: Math.floor(new Date(data.covered_from).getTime() / 1000),
    to: Math.floor(new Date(data.covered_to).getTime() / 1000),
  } satisfies StoredCandleCoverage;
}

export async function persistStoredCandleCoverage({
  from,
  interval,
  symbol,
  to,
}: {
  from: number;
  interval: string;
  symbol: string;
  to: number;
}) {
  const client = getMarketStorageClient();

  if (!client) {
    return;
  }

  const { error } = await client.rpc("record_market_candle_coverage", {
    p_covered_from: new Date(from * 1000).toISOString(),
    p_covered_to: new Date(to * 1000).toISOString(),
    p_interval: interval,
    p_symbol: symbol,
  });

  if (error) {
    reportStorageError(error);
  }
}

async function readStoredValue<T>(key: string) {
  const client = getMarketStorageClient();

  if (!client) {
    return null;
  }

  const { data, error } = await client
    .from("market_data_cache")
    .select("value,expires_at,stale_until")
    .eq("cache_key", key)
    .maybeSingle();

  if (error) {
    reportStorageError(error);
    return null;
  }

  return data ? rememberValue(key, data as StoredCacheEntry<T>) : null;
}

async function claimRefresh(key: string) {
  const client = getMarketStorageClient();

  if (!client) {
    return true;
  }

  const { data, error } = await client.rpc("claim_market_data_cache_refresh", {
    p_cache_key: key,
    p_lock_seconds: REFRESH_LOCK_MS / 1000,
  });

  if (error) {
    reportStorageError(error);
    return true;
  }

  return data === true;
}

async function persistValue<T>(key: string, value: T, ttlMs: number, staleMs: number) {
  const client = getMarketStorageClient();

  if (!client) {
    return;
  }

  const now = Date.now();
  const { error } = await client.from("market_data_cache").upsert({
    cache_key: key,
    expires_at: new Date(now + ttlMs).toISOString(),
    refreshing_until: null,
    stale_until: new Date(now + staleMs).toISOString(),
    updated_at: new Date(now).toISOString(),
    value,
  });

  if (error) {
    reportStorageError(error);
  }
}

async function waitForClaimedValue<T>(key: string) {
  for (let attempt = 0; attempt < REFRESH_WAIT_ATTEMPTS; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, REFRESH_WAIT_MS));
    const stored = await readStoredValue<T>(key);

    if (stored?.value !== undefined && stored.expiresAt > Date.now()) {
      return stored.value;
    }
  }

  return undefined;
}

export async function readMarketCache<T>({
  key,
  load,
  staleMs,
  ttlMs,
}: {
  key: string;
  load: () => Promise<T>;
  staleMs: number;
  ttlMs: number;
}) {
  const now = Date.now();
  const existing = marketCache.get(key) as CacheEntry<T> | undefined;

  if (existing?.value !== undefined && existing.expiresAt > now) {
    return existing.value;
  }

  if (existing?.pending) {
    return existing.pending;
  }

  const stored = await readStoredValue<T>(key);

  if (stored?.value !== undefined && stored.expiresAt > now) {
    return stored.value;
  }

  const staleEntry = stored ?? existing;
  const ownsRefresh = await claimRefresh(key);

  if (!ownsRefresh) {
    if (staleEntry?.value !== undefined && staleEntry.staleUntil > now) {
      return staleEntry.value;
    }

    const refreshedValue = await waitForClaimedValue<T>(key);

    if (refreshedValue !== undefined) {
      return refreshedValue;
    }
  }

  const activeRequest = marketCache.get(key) as CacheEntry<T> | undefined;

  if (activeRequest?.pending) {
    return activeRequest.pending;
  }

  if (activeRequest?.value !== undefined && activeRequest.expiresAt > Date.now()) {
    return activeRequest.value;
  }

  const pending = load()
    .then(async (value) => {
      marketCache.set(key, {
        expiresAt: Date.now() + ttlMs,
        staleUntil: Date.now() + staleMs,
        value,
      });
      await persistValue(key, value, ttlMs, staleMs);

      return value;
    })
    .catch((error) => {
      if (staleEntry?.value !== undefined && staleEntry.staleUntil > now) {
        marketCache.set(key, staleEntry);
        return staleEntry.value;
      }

      marketCache.delete(key);
      throw error;
    });

  marketCache.set(key, {
    expiresAt: existing?.expiresAt ?? 0,
    pending,
    staleUntil: existing?.staleUntil ?? 0,
    value: existing?.value,
  });

  return pending;
}

export function getMarketCacheSize() {
  return marketCache.size;
}

export function resetMarketCacheForTests() {
  marketCache.clear();
  marketStorageClient = undefined;
  loggedStorageError = false;
}

export function setMarketStorageClientForTests(client: SupabaseClient | null) {
  marketCache.clear();
  marketStorageClient = client;
  loggedStorageError = false;
}
