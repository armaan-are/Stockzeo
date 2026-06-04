import { apiOk } from "@/lib/api/responses";
import { requireSupabaseUser, routeError } from "@/lib/api/guards";
import {
  buildPortfolioMarketChartPoints,
  type PortfolioChartRange,
} from "@/lib/market/portfolio-chart";

export const dynamic = "force-dynamic";

const ranges = new Set<PortfolioChartRange>([
  "1d",
  "5d",
  "1w",
  "1m",
  "3m",
  "1y",
  "all",
  "custom",
]);

export async function GET(request: Request) {
  try {
    const auth = await requireSupabaseUser(request, {
      limit: 60,
      scope: "mobile-dashboard-performance:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) return auth.response;

    const requestedRange = new URL(request.url).searchParams.get("range");
    const range = ranges.has(requestedRange as PortfolioChartRange)
      ? (requestedRange as PortfolioChartRange)
      : "1d";
    const { supabase, user } = auth;
    const [holdingsResult, tradesResult] = await Promise.all([
      supabase
        .from("holdings")
        .select("symbol,quantity")
        .eq("user_id", user.id),
      supabase
        .from("trades")
        .select("symbol,side,quantity,created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true }),
    ]);

    if (holdingsResult.error) throw new Error(holdingsResult.error.message);
    if (tradesResult.error) throw new Error(tradesResult.error.message);

    const points = await buildPortfolioMarketChartPoints({
      holdings: holdingsResult.data ?? [],
      nowTimestamp: Date.now(),
      range,
      trades: tradesResult.data ?? [],
    });

    return apiOk({ points });
  } catch (error) {
    return routeError(error, "Unable to load mobile dashboard performance.", 400);
  }
}
