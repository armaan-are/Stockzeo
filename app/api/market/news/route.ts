import { apiOk } from "@/lib/api/responses";
import { guardPublicRead, routeError } from "@/lib/api/guards";
import { getMarketNews } from "@/lib/market/finnhub";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    guardPublicRead(request, {
      limit: 60,
      scope: "market-news",
      windowMs: 60_000,
    });
    const news = await getMarketNews();
    return apiOk({ news });
  } catch (error) {
    return routeError(error, "Unable to load market news.", 503);
  }
}
