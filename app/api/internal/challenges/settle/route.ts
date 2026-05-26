import { apiError, apiOk } from "@/lib/api/responses";
import { settleExpiredCompetitionRounds } from "@/lib/challenges/settlement";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = process.env.CHALLENGE_SETTLEMENT_SECRET;
  const presented = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (!secret || presented !== secret) {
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
