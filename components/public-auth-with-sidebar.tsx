import AppSidebar from "@/components/app-sidebar";
import { ContentContainer } from "@/components/content-container";
import PublicAuthLanding from "@/components/public-auth-landing";
import Link from "next/link";

export default function PublicAuthWithSidebar({
  authDestination,
  authError,
  current = "dashboard",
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
    <div className="min-h-screen bg-[#0B1426] text-white font-bold">
      <div className="grid min-h-screen lg:h-screen lg:grid-cols-[240px_1fr] lg:overflow-hidden">
        <AppSidebar current={current} requireAuth />
        <div className="min-w-0 lg:overflow-y-auto">
          <header className="bg-[#101b2d] py-5">
            <ContentContainer className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm font-black uppercase tracking-[0.16em] text-white/50">
                StockZeo
              </p>
              <nav className="flex flex-wrap gap-5 text-sm font-extrabold text-white/70">
                <Link className="transition hover:text-white" href="/about">
                  About
                </Link>
                <Link className="transition hover:text-white" href="/support">
                  Support
                </Link>
                <Link className="transition hover:text-white" href="/privacy">
                  Privacy
                </Link>
              </nav>
            </ContentContainer>
          </header>
          <PublicAuthLanding
            authDestination={authDestination}
            authError={authError}
            initialMode={initialMode}
            nextPath={nextPath}
            surface={surface}
            statusMessage={statusMessage}
          />
        </div>
      </div>
    </div>
  );
}
