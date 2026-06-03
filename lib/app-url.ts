export const PUBLIC_RELEASE_ORIGIN = "https://stockzeo.armaanare4.workers.dev";
export const LOCAL_DEV_ORIGIN = "http://localhost:3000";

function normalizeOrigin(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function getConfiguredAppOrigin() {
  return normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL) ?? PUBLIC_RELEASE_ORIGIN;
}

export function getRequestAppOrigin(headers: Headers) {
  const forwardedHost = headers.get("x-forwarded-host");
  const forwardedOrigin = forwardedHost
    ? `${headers.get("x-forwarded-proto") ?? "https"}://${forwardedHost}`
    : null;

  return (
    normalizeOrigin(headers.get("origin")) ??
    normalizeOrigin(forwardedOrigin) ??
    getConfiguredAppOrigin()
  );
}

export function createAppUrl(path: string, origin = getConfiguredAppOrigin()) {
  return new URL(path, origin).toString();
}
