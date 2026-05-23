import { apiOk } from "@/lib/api/responses";
import {
  guardMutation,
  readJsonBody,
  requireSupabaseUser,
  routeError,
} from "@/lib/api/guards";
import { markOnboardingCompleted } from "@/lib/onboarding/account";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

type OnboardingCompleteBody = {
  startingCash?: unknown;
};

export async function POST(request: Request) {
  try {
    guardMutation(request, {
      limit: 20,
      scope: "onboarding-complete",
      windowMs: 60_000,
    });

    const auth = await requireSupabaseUser(request, {
      limit: 10,
      scope: "onboarding-complete:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      throw new Error("You must be signed in to update onboarding.");
    }

    const body = await readJsonBody<OnboardingCompleteBody>(request);
    const requestedStartingCash =
      typeof body.startingCash === "number" ? body.startingCash : undefined;

    if (
      requestedStartingCash !== undefined &&
      (!Number.isFinite(requestedStartingCash) ||
        requestedStartingCash < 1 ||
        requestedStartingCash > 1000)
    ) {
      throw new Error(
        "Start with $1,000 for now. You can add more virtual cash later from the homepage."
      );
    }

    const error = await markOnboardingCompleted(
      auth.supabase,
      auth.user.id,
      requestedStartingCash
    );

    if (error) {
      throw new Error(error.message);
    }

    revalidatePath("/dashboard");
    revalidatePath("/settings");

    return apiOk({ hasCompletedOnboarding: true });
  } catch (error) {
    return routeError(error, "Unable to update onboarding.", 400);
  }
}
