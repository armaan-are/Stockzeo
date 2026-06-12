import { apiOk } from "@/lib/api/responses";
import { guardPublicRead, routeError } from "@/lib/api/guards";
import { getDailyMarketSnapshot } from "@/lib/market/daily-snapshot";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await guardPublicRead(request, {
      limit: 60,
      scope: "market-trending",
      windowMs: 60_000,
    });
    return apiOk(await getDailyMarketSnapshot(), 200, { maxAgeSeconds: 60 });
  } catch (error) {
    return routeError(error, "Unable to load trending stocks.", 503);
  }
}
