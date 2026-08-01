import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_STARTING_CASH } from "@/lib/trading/constants";
import { createServiceClient } from "@/lib/supabase/service";

export const achievementSeeds = [
  {
    description: "Create your Stockzeo account and starter portfolio.",
    display_order: 1,
    icon: "SZ",
    name: "Account Opened",
    slug: "account-opened",
  },
  {
    description: "Place your first paper trade.",
    display_order: 2,
    icon: "1T",
    name: "First Trade",
    slug: "first-trade",
  },
  {
    description: "Complete a sell order above average cost.",
    display_order: 3,
    icon: "GL",
    name: "Green Ledger",
    slug: "green-ledger",
  },
  {
    description: "Join your first challenge.",
    display_order: 4,
    icon: "CH",
    name: "Challenge Accepted",
    slug: "challenge-accepted",
  },
  {
    description: "Place a trade inside a challenge bankroll.",
    display_order: 5,
    icon: "CT",
    name: "Challenge Trader",
    slug: "challenge-trader",
  },
  {
    description: "Grow total account value above the starter balance.",
    display_order: 6,
    icon: "UP",
    name: "Above Water",
    slug: "above-water",
  },
] as const;

export async function awardAchievement(
  supabase: SupabaseClient,
  userId: string,
  slug: string
) {
  // Achievement unlocks are financial/progression ledger writes. They must not
  // depend on the authenticated client's direct table privileges.
  void supabase;
  const service = createServiceClient();
  const { data: achievement, error: achievementError } = await service
    .from("achievements")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (achievementError) {
    throw new Error(achievementError.message);
  }

  if (!achievement?.id) {
    return;
  }

  const { error } = await service.from("user_achievements").upsert(
    {
      achievement_id: achievement.id,
      user_id: userId,
    },
    { onConflict: "user_id,achievement_id", ignoreDuplicates: true }
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function evaluatePortfolioAchievements(
  supabase: SupabaseClient,
  userId: string,
  totalAccountValue: number,
  startingBalance = DEFAULT_STARTING_CASH
) {
  if (totalAccountValue > startingBalance) {
    await awardAchievement(supabase, userId, "above-water");
  }
}
