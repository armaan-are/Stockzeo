import { createServiceClient } from "@/lib/supabase/service";

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

type RateLimitOptions = {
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

function getRequestIp(request: Request) {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("true-client-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}

export function getRateLimitKey(request: Request, scope: string, userId?: string) {
  return `${scope}:${userId || getRequestIp(request)}`;
}

function checkInMemoryRateLimit({ key, limit, windowMs }: RateLimitOptions): RateLimitResult {
  const now = Date.now();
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

  const { data, error } = await service.rpc("check_api_rate_limit", {
    p_key: options.key,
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
