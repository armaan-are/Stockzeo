import PublicAuthWithSidebar from "@/components/public-auth-with-sidebar";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams?: Promise<{ authError?: string; authStatus?: string; mode?: string }>;
}) {
  if (hasSupabaseConfig()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      redirect("/dashboard");
    }
  }

  const resolvedSearchParams = await searchParams;
  const mode = resolvedSearchParams?.mode === "signup" ? "signup" : "login";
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
      initialMode={mode}
      statusMessage={statusMessage}
    />
  );
}
