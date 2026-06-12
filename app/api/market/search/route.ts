import { apiOk } from "@/lib/api/responses";
import { guardPublicRead, routeError } from "@/lib/api/guards";
import { searchStocks } from "@/lib/market/finnhub";
import { sanitizeSearchTerm } from "@/lib/security/request";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = sanitizeSearchTerm(searchParams.get("q") ?? "", 48);

  try {
    await guardPublicRead(request, {
      limit: 80,
      scope: "market-search",
      windowMs: 60_000,
    });
    const results = await searchStocks(query);
    return apiOk({ results }, 200, { maxAgeSeconds: 30 });
  } catch (error) {
    return routeError(error, "Unable to search stocks.", 503);
  }
}
