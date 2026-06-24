import { apiOk } from "@/lib/api/responses";
import { guardPublicRead, routeError } from "@/lib/api/guards";
import { getMarketMovers } from "@/lib/market/movers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await guardPublicRead(request, {
      limit: 45,
      scope: "market-movers",
      windowMs: 60_000,
    });

    return apiOk(
      { movers: await getMarketMovers() },
      200,
      { maxAgeSeconds: 120, staleWhileRevalidateSeconds: 300 }
    );
  } catch (error) {
    return routeError(error, "Unable to load market movers.", 503);
  }
}
