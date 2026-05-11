import { apiError, apiOk } from "@/lib/api/responses";
import { searchStocks } from "@/lib/market/finnhub";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";

  try {
    const results = await searchStocks(query);
    return apiOk({ results });
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Unable to search stocks.",
      503
    );
  }
}
