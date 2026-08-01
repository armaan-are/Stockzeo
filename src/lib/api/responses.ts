import { withPublicCacheHeaders } from "@/lib/api/cache-headers";

export function apiError(
  message: string,
  status = 400,
  code = getDefaultErrorCode(status)
) {
  return Response.json(
    { code, error: message },
    { headers: { "Cache-Control": "no-store" }, status }
  );
}

function getDefaultErrorCode(status: number) {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 413) return "body_too_large";
  if (status === 415) return "unsupported_media_type";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "service_unavailable";
  return "invalid_request";
}

export function apiOk<T>(
  data: T,
  status = 200,
  cache?: { maxAgeSeconds: number; staleWhileRevalidateSeconds?: number }
) {
  const response = Response.json(data, { status });

  if (!cache) {
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  return withPublicCacheHeaders(response, cache);
}
