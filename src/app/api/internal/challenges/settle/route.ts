import { apiError, apiOk } from "@/lib/api/responses";
import { settleExpiredCompetitionRounds } from "@/lib/challenges/settlement";
import { assertRateLimit, getRateLimitKey } from "@/lib/security/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";
import { timingSafeEqual } from "node:crypto";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = process.env.CHALLENGE_SETTLEMENT_SECRET;
  const presented = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  try {
    await assertRateLimit({
      key: getRateLimitKey(request, "challenge-settlement"),
      limit: 12,
      windowMs: 60_000,
    });
  } catch {
    return apiError("Settlement request rate limit exceeded.", 429);
  }

  if (!secret || !presented || !secretsMatch(secret, presented)) {
    return apiError("Unauthorized settlement request.", 401);
  }

  try {
    const settledRounds = await settleExpiredCompetitionRounds(createServiceClient());
    return apiOk({ settledRounds });
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Unable to settle challenge rounds.",
      500
    );
  }
}

// Vercel Cron invokes configured paths with GET. Cloudflare and manual
// operators may continue to use POST with the same bearer secret.
export const GET = POST;

function secretsMatch(expected: string, presented: string) {
  const expectedBuffer = Buffer.from(expected);
  const presentedBuffer = Buffer.from(presented);

  return (
    expectedBuffer.length === presentedBuffer.length &&
    timingSafeEqual(expectedBuffer, presentedBuffer)
  );
}
