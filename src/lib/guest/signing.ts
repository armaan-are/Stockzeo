import {
  normalizeGuestPortfolio,
  type GuestPortfolioState,
} from "@/lib/guest/portfolio";
import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_VERSION = "g1";
const MIN_SECRET_LENGTH = 32;
const MAX_TOKEN_LENGTH = 96_000;

export function signGuestPortfolio(state: GuestPortfolioState) {
  const normalized = normalizeGuestPortfolio(state);
  const payload = Buffer.from(JSON.stringify(normalized), "utf8").toString("base64url");
  const message = `${TOKEN_VERSION}.${payload}`;
  const signature = createHmac("sha256", getSigningSecret())
    .update(message)
    .digest("base64url");

  return `${message}.${signature}`;
}

export function verifyGuestPortfolioToken(token: string) {
  if (!token || token.length > MAX_TOKEN_LENGTH) {
    throw new Error("Guest portfolio token is invalid.");
  }

  const [version, payload, providedSignature, extra] = token.split(".");

  if (version !== TOKEN_VERSION || !payload || !providedSignature || extra) {
    throw new Error("Guest portfolio token is invalid.");
  }

  const message = `${version}.${payload}`;
  const expectedSignature = createHmac("sha256", getSigningSecret())
    .update(message)
    .digest();
  let signature: Buffer;

  try {
    signature = Buffer.from(providedSignature, "base64url");
  } catch {
    throw new Error("Guest portfolio token is invalid.");
  }

  if (
    signature.length !== expectedSignature.length ||
    !timingSafeEqual(signature, expectedSignature)
  ) {
    throw new Error("Guest portfolio token is invalid.");
  }

  let decoded: unknown;

  try {
    decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    throw new Error("Guest portfolio token is invalid.");
  }

  return normalizeGuestPortfolio(decoded);
}

function getSigningSecret() {
  const secret = process.env.GUEST_STATE_SIGNING_SECRET?.trim();

  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `GUEST_STATE_SIGNING_SECRET must contain at least ${MIN_SECRET_LENGTH} characters.`
    );
  }

  return secret;
}
