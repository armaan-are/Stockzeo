import { ensureAuthenticatedUserSetup } from "@/app/auth/actions";
import {
  PASSWORD_RESET_COOKIE,
  verifyPasswordResetRequest,
} from "@/lib/security/password-reset";
import { sanitizeReturnPath } from "@/lib/security/request";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const type = requestUrl.searchParams.get("type");
  const next = sanitizeReturnPath(requestUrl.searchParams.get("next"));
  const resetRequestToken = requestUrl.searchParams.get("reset_request") ?? "";

  if (!code || !hasSupabaseConfig()) {
    return NextResponse.redirect(new URL("/login", requestUrl.origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.warn("[auth] OAuth callback exchange failed.", error);
    return NextResponse.redirect(
      new URL(
        "/login?authError=Unable%20to%20finish%20signing%20in.%20Please%20try%20again.",
        requestUrl.origin
      )
    );
  }

  const isPasswordRecovery = next === "/reset-password" || type === "recovery";

  if (isPasswordRecovery) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.redirect(new URL("/login", requestUrl.origin));
    }

    try {
      const resetRequest = await verifyPasswordResetRequest(
        createServiceClient(),
        user,
        resetRequestToken
      );
      const response = NextResponse.redirect(
        new URL("/reset-password", requestUrl.origin)
      );

      response.cookies.set(PASSWORD_RESET_COOKIE, resetRequestToken, {
        expires: new Date(resetRequest.expires_at),
        httpOnly: true,
        path: "/reset-password",
        sameSite: "lax",
        secure: requestUrl.protocol === "https:",
      });

      return response;
    } catch (resetError) {
      await supabase.auth.signOut({ scope: "global" });
      return NextResponse.redirect(
        new URL(
          `/login?authError=${encodeURIComponent(
            resetError instanceof Error
              ? resetError.message
              : "This password reset link is invalid or expired."
          )}`,
          requestUrl.origin
        )
      );
    }
  }

  const setupError = await ensureAuthenticatedUserSetup(supabase);

  if (setupError) {
    console.error("[auth] OAuth account setup failed.", setupError);
    return NextResponse.redirect(
      new URL(
        "/login?authError=Unable%20to%20finish%20setting%20up%20your%20account.",
        requestUrl.origin
      )
    );
  }

  return NextResponse.redirect(new URL(next, requestUrl.origin));
}
