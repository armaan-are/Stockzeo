import {
  GUEST_ACCOUNT_REQUIRED_MESSAGE,
  isAnonymousUser,
} from "@/lib/auth/guest";
import { apiError } from "@/lib/api/responses";
import { ApiRequestError, requestError } from "@/lib/api/errors";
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

  if (rate) {
    await assertRateLimit({
      key: getRateLimitKey(request, `${rate.scope}:ip`),
      limit: Math.max(rate.limit * 3, rate.limit + 20),
      windowMs: rate.windowMs,
    });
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
  const contentType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();

  if (
    contentType !== "application/json" &&
    !contentType?.endsWith("+json")
  ) {
    throw requestError(
      "Content-Type must be application/json.",
      415,
      "unsupported_media_type"
    );
  }

  const declaredLength = Number(request.headers.get("content-length"));

  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw requestError("Request body is too large.", 413, "body_too_large");
  }

  const body = await request.arrayBuffer();

  if (body.byteLength > maxBytes) {
    throw requestError("Request body is too large.", 413, "body_too_large");
  }

  let text: string;

  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(body);
  } catch {
    throw requestError("Request body must be valid UTF-8.", 400, "invalid_encoding");
  }

  if (!text.trim()) {
    return {} as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw requestError("Request body must be valid JSON.", 400, "invalid_json");
  }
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
    return apiError(error.message, 429, "rate_limited");
  }

  if (error instanceof Error && error.name === "RateLimitUnavailableError") {
    return apiError(error.message, 503, "rate_limit_unavailable");
  }

  if (error instanceof ApiRequestError) {
    return apiError(error.message, error.status, error.code);
  }

  console.error("[api] Request failed.", error);
  return apiError(fallback, defaultStatus);
}

function getBearerToken(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const [scheme, token] = authorization.split(/\s+/, 2);

  return scheme?.toLowerCase() === "bearer" && token && token.length <= 8192
    ? token
    : "";
}
