import {
  GUEST_ACCOUNT_REQUIRED_MESSAGE,
  isAnonymousUser,
} from "@/lib/auth/guest";
import { apiError } from "@/lib/api/responses";
import { assertSameOrigin } from "@/lib/security/request";
import { assertRateLimit, getRateLimitKey } from "@/lib/security/rate-limit";
import {
  createBearerClient,
  createClient,
  hasSupabaseConfig,
} from "@/lib/supabase/server";

type JsonOptions = {
  maxBytes?: number;
};

type RateLimitOptions = {
  limit: number;
  scope: string;
  windowMs: number;
};

export async function requireSupabaseUser(request: Request, rate?: RateLimitOptions) {
  if (!hasSupabaseConfig()) {
    throw new Error("Add your Supabase URL and anon key to .env.local.");
  }

  const bearerToken = getBearerToken(request);
  const supabase = bearerToken
    ? createBearerClient(bearerToken)
    : await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { response: apiError("You must be signed in.", 401), supabase, user: null };
  }

  if (rate) {
    await assertRateLimit({
      key: getRateLimitKey(request, rate.scope, user.id),
      limit: rate.limit,
      windowMs: rate.windowMs,
    });
  }

  return { response: null, supabase, user };
}

export async function requireRegisteredUser(request: Request, rate?: RateLimitOptions) {
  const auth = await requireSupabaseUser(request, rate);

  if (auth.response || !auth.user) {
    return auth;
  }

  if (isAnonymousUser(auth.user)) {
    return {
      response: apiError(GUEST_ACCOUNT_REQUIRED_MESSAGE, 403),
      supabase: auth.supabase,
      user: null,
    };
  }

  return auth;
}

export async function readJsonBody<T>(
  request: Request,
  { maxBytes = 20_000 }: JsonOptions = {}
) {
  const text = await request.text();

  if (text.length > maxBytes) {
    throw new Error("Request body is too large.");
  }

  if (!text.trim()) {
    return {} as T;
  }

  return JSON.parse(text) as T;
}

export async function guardMutation(request: Request, rate: RateLimitOptions) {
  if (!getBearerToken(request)) {
    assertSameOrigin(request);
  }

  await assertRateLimit({
    key: getRateLimitKey(request, rate.scope),
    limit: rate.limit,
    windowMs: rate.windowMs,
  });
}

export async function guardPublicRead(request: Request, rate: RateLimitOptions) {
  await assertRateLimit({
    key: getRateLimitKey(request, rate.scope),
    limit: rate.limit,
    windowMs: rate.windowMs,
  });
}

export function routeError(error: unknown, fallback: string, defaultStatus = 400) {
  if (error instanceof Error && error.name === "RateLimitError") {
    return apiError(error.message, 429);
  }

  return apiError(error instanceof Error ? error.message : fallback, defaultStatus);
}

function getBearerToken(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const [scheme, token] = authorization.split(/\s+/, 2);

  return scheme?.toLowerCase() === "bearer" && token ? token : "";
}
