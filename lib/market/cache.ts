type CacheEntry<T> = {
  expiresAt: number;
  pending?: Promise<T>;
  staleUntil: number;
  value?: T;
};

const marketCache = new Map<string, CacheEntry<unknown>>();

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

  const pending = load()
    .then((value) => {
      marketCache.set(key, {
        expiresAt: Date.now() + ttlMs,
        staleUntil: Date.now() + staleMs,
        value,
      });

      return value;
    })
    .catch((error) => {
      if (existing?.value !== undefined && existing.staleUntil > now) {
        marketCache.set(key, existing);
        return existing.value;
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
