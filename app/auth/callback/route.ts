import { ensureAuthenticatedUserSetup } from "@/app/auth/actions";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next") ?? "/dashboard";

  if (!code || !hasSupabaseConfig()) {
    return NextResponse.redirect(new URL("/", requestUrl.origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(
      new URL(`/?authError=${encodeURIComponent(error.message)}`, requestUrl.origin)
    );
  }

  const setupError = await ensureAuthenticatedUserSetup(supabase);

  if (setupError) {
    return NextResponse.redirect(
      new URL(
        `/?authError=${encodeURIComponent(setupError.message)}`,
        requestUrl.origin
      )
    );
  }

  return NextResponse.redirect(new URL(next, requestUrl.origin));
}
