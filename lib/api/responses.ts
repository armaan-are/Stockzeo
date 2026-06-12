import { withPublicCacheHeaders } from "@/lib/api/cache-headers";

export function apiError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export function apiOk<T>(
  data: T,
  status = 200,
  cache?: { maxAgeSeconds: number; staleWhileRevalidateSeconds?: number }
) {
  const response = Response.json(data, { status });

  if (!cache) {
    return response;
  }

  return withPublicCacheHeaders(response, cache);
}
