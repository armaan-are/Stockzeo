import { awardAchievement } from "@/lib/achievements/engine";
import { apiOk } from "@/lib/api/responses";
import { guardMutation, readJsonBody, requireSupabaseUser, routeError } from "@/lib/api/guards";
import { isAnonymousUser } from "@/lib/auth/guest";
import { assertRateLimit, getRateLimitKey } from "@/lib/security/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";
import { DEFAULT_STARTING_CASH } from "@/lib/trading/constants";

export const dynamic = "force-dynamic";

type SetupBody = {
  age?: unknown;
  firstName?: unknown;
  lastName?: unknown;
};

export async function POST(request: Request) {
  try {
    await guardMutation(request, {
      limit: 20,
      scope: "mobile-auth-setup",
      windowMs: 60_000,
    });

    const auth = await requireSupabaseUser(request, {
      limit: 20,
      scope: "mobile-auth-setup:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const anonymous = isAnonymousUser(user);

    if (anonymous) {
      await assertRateLimit({
        key: getRateLimitKey(request, "mobile-auth-setup:anonymous"),
        limit: 8,
        windowMs: 60_000,
      });
    }

    const body = await readJsonBody<SetupBody>(request);
    const metadata = user.user_metadata ?? {};
    const fullName =
      typeof metadata.full_name === "string" ? metadata.full_name.trim() : "";
    const [fallbackFirstName = anonymous ? "Guest" : "StockZeo", ...fallbackLastNameParts] =
      fullName.split(" ").filter(Boolean);
    const firstName =
      typeof body.firstName === "string" && body.firstName.trim()
        ? body.firstName.trim()
        : typeof metadata.first_name === "string" && metadata.first_name.trim()
          ? metadata.first_name.trim()
          : fallbackFirstName;
    const lastName =
      typeof body.lastName === "string" && body.lastName.trim()
        ? body.lastName.trim()
        : typeof metadata.last_name === "string" && metadata.last_name.trim()
          ? metadata.last_name.trim()
          : fallbackLastNameParts.join(" ") || (anonymous ? "Trader" : "Trader");
    const submittedAge = Number(body.age);
    const metadataAge = Number(metadata.age);
    const age = Number.isInteger(submittedAge) && submittedAge > 0
      ? submittedAge
      : Number.isInteger(metadataAge) && metadataAge > 0
        ? metadataAge
        : null;

    if (!firstName || !lastName) {
      throw new Error("Unable to determine profile name.");
    }

    const starterCashBalance = DEFAULT_STARTING_CASH;
    const { error: profileError } = await supabase.from("users").upsert(
      {
        auth_user_id: user.id,
        "First Name": firstName,
        "Last Name": lastName,
        age,
        email: user.email ?? (anonymous ? "" : ""),
        role: "user",
      },
      { onConflict: "auth_user_id" },
    );

    if (profileError) {
      throw new Error(profileError.message);
    }

    const { error: portfolioError } = await createServiceClient().rpc(
      "initialize_portfolio_account",
      {
        p_starting_cash: starterCashBalance,
        p_user_id: user.id,
      }
    );

    if (portfolioError) {
      throw new Error(portfolioError.message);
    }

    await awardAchievement(supabase, user.id, "account-opened");

    return apiOk({
      isAnonymous: anonymous,
      message: "Account setup complete.",
      status: "success",
    });
  } catch (error) {
    return routeError(error, "Unable to complete mobile account setup.", 400);
  }
}
