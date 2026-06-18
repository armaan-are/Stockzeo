import { apiOk } from "@/lib/api/responses";
import { guardMutation, readJsonBody, requireSupabaseUser, routeError } from "@/lib/api/guards";
import {
  getAccountSnapshot,
  toMoney,
  writePortfolioSnapshot,
} from "@/lib/trading/account";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

async function getDepositAmount(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    const body = await readJsonBody<{ amount?: unknown }>(request);
    return Number(body.amount);
  }

  const formData = await request.formData();
  return Number(formData.get("amount"));
}

export async function POST(request: Request) {
  const acceptsHtml = request.headers.get("accept")?.includes("text/html");

  try {
    await guardMutation(request, { limit: 10, scope: "portfolio-deposit", windowMs: 60_000 });

    const amount = getCleanAmount(await getDepositAmount(request));

    if (amount <= 0) {
      throw new Error("Deposit amount must be greater than $0.");
    }

    if (amount > 1000000) {
      throw new Error("Single deposits are capped at $1,000,000.");
    }

    const auth = await requireSupabaseUser(request, {
      limit: 10,
      scope: "portfolio-deposit:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      throw new Error("You must be signed in to deposit funds.");
    }

    const { supabase, user } = auth;

    const snapshot = await getAccountSnapshot(supabase, user.id);
    const portfolio = snapshot.portfolio;
    const currentCash = Number(portfolio?.cash_balance ?? 0);
    const currentPortfolioValue = Number(portfolio?.total_value ?? 0);
    const cashBalance = toMoney(currentCash + amount);

    const { error } = await supabase
      .from("portfolios")
      .update({
        cash_balance: cashBalance,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);

    if (error) {
      throw new Error(error.message);
    }

    await writePortfolioSnapshot(
      supabase,
      user.id,
      cashBalance,
      currentPortfolioValue
    );
    revalidatePath("/dashboard");
    revalidatePath("/trade");

    if (acceptsHtml) {
      redirect("/dashboard");
    }

    return apiOk({
      account: await getAccountSnapshot(supabase, user.id),
      message: `Deposited ${amount.toLocaleString("en-US", {
        currency: "USD",
        style: "currency",
      })}.`,
    });
  } catch (error) {
    if (acceptsHtml) {
      redirect("/dashboard");
    }

    return routeError(error, "Unable to deposit funds.", 400);
  }
}

function getCleanAmount(amount: number) {
  if (!Number.isFinite(amount)) {
    return 0;
  }

  return toMoney(amount);
}
