import { createServiceClient } from "@/lib/supabase/service";
import { createHash } from "node:crypto";

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

type RateLimitOptions = {
  failClosed?: boolean;
  key: string;
  limit: number;
  windowMs: number;
};

type RateLimitResult = {
  limited: boolean;
  remaining: number;
  resetAt: number;
};

const buckets = new Map<string, RateLimitBucket>();
let serviceRateLimitsAvailable: boolean | undefined;
let checksSinceMemoryCleanup = 0;
let lastDistributedCleanupAt = 0;
const DISTRIBUTED_CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
const MAX_MEMORY_BUCKETS = 10_000;

type HeaderReader = Pick<Headers, "get">;
type HeaderSource = HeaderReader | Pick<Request, "headers">;

export function getRequestIp(source: HeaderSource) {
  // Next.js ReadonlyHeaders is backed by HeadersAdapter, which exposes an
  // internal `headers` property as well as the public Headers API. Detect the
  // public reader first so it is not mistaken for a Request object.
  const requestHeaders =
    typeof (source as HeaderReader).get === "function"
      ? (source as HeaderReader)
      : (source as Pick<Request, "headers">).headers;

  return (
    requestHeaders.get("cf-connecting-ip") ||
    requestHeaders.get("true-client-ip") ||
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    requestHeaders.get("x-real-ip") ||
    "local"
  );
}

export function getRateLimitKey(request: Request, scope: string, userId?: string) {
  return `${scope}:${userId || getRequestIp(request)}`;
}

export function getHeaderRateLimitKey(
  requestHeaders: HeaderReader,
  scope: string,
  suffix?: string
) {
  const ip = getRequestIp(requestHeaders);
  return `${scope}:${ip}${suffix ? `:${suffix}` : ""}`;
}

function cleanupMemoryBuckets(now: number) {
  checksSinceMemoryCleanup += 1;

  if (
    checksSinceMemoryCleanup < 100 &&
    buckets.size < MAX_MEMORY_BUCKETS
  ) {
    return;
  }

  checksSinceMemoryCleanup = 0;

  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }

  while (buckets.size > MAX_MEMORY_BUCKETS) {
    const oldestKey = buckets.keys().next().value as string | undefined;

    if (!oldestKey) break;
    buckets.delete(oldestKey);
  }
}

function checkInMemoryRateLimit({ key, limit, windowMs }: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  cleanupMemoryBuckets(now);
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { limited: false, remaining: Math.max(0, limit - 1), resetAt };
  }

  if (bucket.count >= limit) {
    return { limited: true, remaining: 0, resetAt: bucket.resetAt };
  }

  bucket.count += 1;

  return {
    limited: false,
    remaining: Math.max(0, limit - bucket.count),
    resetAt: bucket.resetAt,
  };
}

function tryGetServiceClient() {
  if (serviceRateLimitsAvailable === false) {
    return null;
  }

  try {
    const client = createServiceClient();
    serviceRateLimitsAvailable = true;
    return client;
  } catch {
    serviceRateLimitsAvailable = false;
    return null;
  }
}

async function checkDistributedRateLimit(
  options: RateLimitOptions
): Promise<RateLimitResult | null> {
  const service = tryGetServiceClient();

  if (!service) {
    return null;
  }

  const now = Date.now();

  if (now - lastDistributedCleanupAt >= DISTRIBUTED_CLEANUP_INTERVAL_MS) {
    lastDistributedCleanupAt = now;
    const { error: cleanupError } = await service
      .from("api_rate_limits")
      .delete()
      .lt("reset_at", new Date(now).toISOString());

    if (cleanupError) {
      console.warn("[rate-limit] Expired bucket cleanup failed.");
    }
  }

  const { data, error } = await service.rpc("check_api_rate_limit", {
    p_key: createHash("sha256").update(options.key).digest("hex"),
    p_limit: options.limit,
    p_window_ms: options.windowMs,
  });

  if (error || !data || typeof data !== "object") {
    return null;
  }

  const payload = data as {
    limited?: boolean;
    remaining?: number;
    reset_at?: string;
  };

  return {
    limited: Boolean(payload.limited),
    remaining: Number(payload.remaining ?? 0),
    resetAt: payload.reset_at
      ? new Date(payload.reset_at).getTime()
      : Date.now() + options.windowMs,
  };
}

export async function checkRateLimit(
  options: RateLimitOptions
): Promise<RateLimitResult> {
  const distributed = await checkDistributedRateLimit(options);

  if (distributed) {
    return distributed;
  }

  if (options.failClosed ?? process.env.NODE_ENV === "production") {
    const error = new Error(
      "Security throttling is temporarily unavailable. Try again shortly."
    );
    error.name = "RateLimitUnavailableError";
    throw error;
  }

  return checkInMemoryRateLimit(options);
}

export async function assertRateLimit(options: RateLimitOptions) {
  const result = await checkRateLimit(options);

  if (result.limited) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((result.resetAt - Date.now()) / 1000)
    );
    const error = new Error(`Too many requests. Try again in ${retryAfterSeconds}s.`);
    error.name = "RateLimitError";
    throw error;
  }

  return result;
}
