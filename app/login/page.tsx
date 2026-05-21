import PublicAuthWithSidebar from "@/components/public-auth-with-sidebar";
import { sanitizeReturnPath } from "@/lib/security/request";

export const dynamic = "force-dynamic";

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
      authError={authError}
      current={current}
      initialMode={mode}
      nextPath={nextPath}
      surface="login"
      statusMessage={statusMessage}
    />
  );
}
