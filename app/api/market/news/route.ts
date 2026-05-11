import { apiError, apiOk } from "@/lib/api/responses";
import { getMarketNews } from "@/lib/market/finnhub";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const news = await getMarketNews();
    return apiOk({ news });
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Unable to load market news.",
      503
    );
  }
}
