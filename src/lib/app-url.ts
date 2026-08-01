export const PUBLIC_RELEASE_ORIGIN = "https://www.stockzeo.com";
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

function isLocalOrigin(origin: string) {
  try {
    const { hostname } = new URL(origin);
    return hostname === "localhost" || hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

function createOriginFromHost(
  host: string | null | undefined,
  protocol: string | null | undefined
) {
  if (!host) {
    return null;
  }

  const normalizedProtocol =
    protocol?.split(",")[0]?.trim() ||
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")
      ? "http"
      : "https");

  return normalizeOrigin(`${normalizedProtocol}://${host.split(",")[0]?.trim()}`);
}

export function getConfiguredAppOrigin() {
  const configuredOrigin = normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL);

  if (
    process.env.NODE_ENV === "production" &&
    configuredOrigin &&
    isLocalOrigin(configuredOrigin)
  ) {
    return PUBLIC_RELEASE_ORIGIN;
  }

  return configuredOrigin ?? PUBLIC_RELEASE_ORIGIN;
}

export function getRequestAppOrigin(headers: Headers) {
  const hostOrigin = createOriginFromHost(
    headers.get("x-forwarded-host") ?? headers.get("host"),
    headers.get("x-forwarded-proto")
  );
  const requestOrigin = normalizeOrigin(headers.get("origin"));

  if (hostOrigin && !isLocalOrigin(hostOrigin)) {
    return hostOrigin;
  }

  return (
    requestOrigin ??
    hostOrigin ??
    getConfiguredAppOrigin()
  );
}

export function createAppUrl(path: string, origin = getConfiguredAppOrigin()) {
  return new URL(path, origin).toString();
}
