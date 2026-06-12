export function withPublicCacheHeaders(
  response: Response,
  { maxAgeSeconds, staleWhileRevalidateSeconds = 30 }: {
    maxAgeSeconds: number;
    staleWhileRevalidateSeconds?: number;
  }
) {
  const next = new Response(response.body, response);
  next.headers.set(
    "Cache-Control",
    `public, max-age=${maxAgeSeconds}, stale-while-revalidate=${staleWhileRevalidateSeconds}`
  );
  return next;
}
