import PublicAuthWithSidebar from "@/components/public-auth-with-sidebar";
import { sanitizeReturnPath } from "@/lib/security/request";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: {
    follow: false,
    index: false,
  },
  title: "Log In",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: Promise<{
    authError?: string;
    authStatus?: string;
    mode?: string;
    next?: string;
  }>;
}) {
  const resolvedSearchParams = await searchParams;
  const mode = resolvedSearchParams?.mode === "signup" ? "signup" : "login";
  const nextPath = sanitizeReturnPath(resolvedSearchParams?.next ?? null);
  const authDestination =
    resolvedSearchParams?.next && nextPath.startsWith("/trade")
      ? "trade stocks"
      : resolvedSearchParams?.next && nextPath.startsWith("/challenges")
        ? "compete in challenges"
        : resolvedSearchParams?.next && nextPath.startsWith("/friends")
          ? "see your friends list"
          : resolvedSearchParams?.next &&
              (nextPath.startsWith("/account") || nextPath.startsWith("/portfolio"))
            ? "manage your account"
            : resolvedSearchParams?.next && nextPath.startsWith("/settings")
              ? "view settings"
              : undefined;
  const current =
    nextPath.startsWith("/trade")
      ? "trade"
      : nextPath.startsWith("/challenges")
        ? "challenges"
        : nextPath.startsWith("/friends")
          ? "friends"
          : nextPath.startsWith("/account") || nextPath.startsWith("/portfolio")
            ? "portfolio"
            : nextPath.startsWith("/settings")
              ? "settings"
              : "dashboard";
  const authError =
    resolvedSearchParams?.authError === "missing-config"
      ? "Add your Supabase URL and anon key to .env.local."
      : resolvedSearchParams?.authError;
  const statusMessage =
    resolvedSearchParams?.authStatus === "password-updated"
      ? "Password updated. Sign in with your new password."
      : undefined;

  return (
    <PublicAuthWithSidebar
      authDestination={authDestination}
      authError={authError}
      current={current}
      initialMode={mode}
      nextPath={nextPath}
      surface="login"
      statusMessage={statusMessage}
    />
  );
}
