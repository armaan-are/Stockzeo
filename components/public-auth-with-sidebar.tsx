import PublicAuthLanding from "@/components/public-auth-landing";

export default function PublicAuthWithSidebar({
  authDestination,
  authError,
  initialMode,
  nextPath,
  surface = "landing",
  statusMessage,
}: {
  authDestination?: string;
  authError?: string;
  current?: "dashboard" | "trade" | "challenges" | "friends" | "portfolio" | "settings";
  initialMode?: "login" | "signup";
  nextPath?: string;
  surface?: "landing" | "login";
  statusMessage?: string;
}) {
  return (
    <PublicAuthLanding
      authDestination={authDestination}
      authError={authError}
      initialMode={initialMode}
      nextPath={nextPath}
      surface={surface}
      statusMessage={statusMessage}
    />
  );
}
