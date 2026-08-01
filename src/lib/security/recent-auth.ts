export const RECENT_AUTH_WINDOW_MS = 15 * 60 * 1000;
export const RECENT_AUTH_MESSAGE =
  "For your security, sign out and sign back in, then retry within 15 minutes.";

export function hasRecentAuthentication(
  lastSignInAt: string | null | undefined,
  now = Date.now()
) {
  if (!lastSignInAt) return false;

  const signedInAt = Date.parse(lastSignInAt);

  if (!Number.isFinite(signedInAt) || signedInAt > now + 60_000) {
    return false;
  }

  return now - signedInAt <= RECENT_AUTH_WINDOW_MS;
}
