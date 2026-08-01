import { requestError } from "../api/errors.ts";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();

  if (fetchSite && fetchSite !== "same-origin") {
    throw requestError(
      "Cross-site requests are not allowed.",
      403,
      "cross_site_request"
    );
  }

  if (!origin || origin === "null") {
    throw requestError(
      "A same-origin request is required.",
      403,
      "missing_origin"
    );
  }

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host") || new URL(request.url).host;
  const forwardedProtocol = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const protocol = forwardedProtocol || new URL(request.url).protocol.replace(":", "");
  let parsedOrigin: URL;

  try {
    parsedOrigin = new URL(origin);
  } catch {
    throw requestError("Invalid request origin.", 403, "invalid_origin");
  }

  if (
    !host ||
    parsedOrigin.host.toLowerCase() !== host.toLowerCase() ||
    parsedOrigin.protocol !== `${protocol}:`
  ) {
    throw requestError(
      "Cross-site requests are not allowed.",
      403,
      "cross_site_request"
    );
  }
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function sanitizeSearchTerm(value: string, maxLength = 64) {
  return value
    .trim()
    .replace(/[^\p{L}\p{N}@._\-\s]/gu, " ")
    .replace(/\s+/g, " ")
    .slice(0, maxLength);
}

export function sanitizeReturnPath(value: string | null, fallback = "/dashboard") {
  if (!value || /[\\\u0000-\u001f\u007f]/.test(value)) {
    return fallback;
  }

  let decodedValue: string;

  try {
    decodedValue = decodeURIComponent(value);
  } catch {
    return fallback;
  }

  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    decodedValue.includes("\\") ||
    decodedValue.startsWith("//")
  ) {
    return fallback;
  }

  try {
    const base = new URL("https://stockzeo.invalid");
    const resolved = new URL(value, base);

    if (resolved.origin !== base.origin) {
      return fallback;
    }

    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
}
