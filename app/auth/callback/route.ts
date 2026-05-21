import { ensureAuthenticatedUserSetup } from "@/app/auth/actions";
import { sanitizeReturnPath } from "@/lib/security/request";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const type = requestUrl.searchParams.get("type");
  const next = sanitizeReturnPath(requestUrl.searchParams.get("next"));

  if (!code || !hasSupabaseConfig()) {
    return NextResponse.redirect(new URL("/login", requestUrl.origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(
      new URL(`/login?authError=${encodeURIComponent(error.message)}`, requestUrl.origin)
    );
  }

  if (next === "/reset-password" || type === "recovery") {
    return NextResponse.redirect(new URL("/reset-password", requestUrl.origin));
  }

  const setupError = await ensureAuthenticatedUserSetup(supabase);

  if (setupError) {
    return NextResponse.redirect(
      new URL(
        `/login?authError=${encodeURIComponent(setupError.message)}`,
        requestUrl.origin
      )
    );
  }

  return NextResponse.redirect(new URL(next, requestUrl.origin));
}
