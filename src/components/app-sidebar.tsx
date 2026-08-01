import StockzeoLogo from "@/components/stockzeo-logo";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import Image from "next/image";
import Link from "next/link";

type SidebarSection =
  | "achievements"
  | "admin"
  | "challenges"
  | "dashboard"
  | "friends"
  | "portfolio"
  | "settings"
  | "trade";

type SidebarItem = {
  href: string;
  activeIcon: string;
  inactiveIcon: string;
  label: string;
  section: SidebarSection;
};

const sidebarItems: SidebarItem[] = [
  {
    href: "/dashboard",
    activeIcon: "/icons/stockzeo-pixel/sidebar-home-selected.png",
    inactiveIcon: "/icons/stockzeo-pixel/sidebar-home.png",
    label: "Home",
    section: "dashboard",
  },
  {
    href: "/trade",
    activeIcon: "/icons/stockzeo-pixel/sidebar-trade-selected.png",
    inactiveIcon: "/icons/stockzeo-pixel/sidebar-trade.png",
    label: "Trade",
    section: "trade",
  },
  {
    href: "/challenges",
    activeIcon: "/icons/stockzeo-pixel/sidebar-challenges-selected.png",
    inactiveIcon: "/icons/stockzeo-pixel/sidebar-challenges.png",
    label: "Challenges",
    section: "challenges",
  },
  {
    href: "/friends",
    activeIcon: "/icons/stockzeo-pixel/sidebar-friends-selected.png",
    inactiveIcon: "/icons/stockzeo-pixel/sidebar-friends.png",
    label: "Friends",
    section: "friends",
  },
  {
    href: "/account",
    activeIcon: "/icons/stockzeo-pixel/sidebar-account-selected.png",
    inactiveIcon: "/icons/stockzeo-pixel/sidebar-account.png",
    label: "Account",
    section: "portfolio",
  },
  {
    href: "/settings",
    activeIcon: "/icons/stockzeo-pixel/sidebar-settings-selected.png",
    inactiveIcon: "/icons/stockzeo-pixel/sidebar-settings.png",
    label: "Settings",
    section: "settings",
  },
  {
    href: "/admin",
    activeIcon: "/icons/stockzeo-pixel/sidebar-admin-selected.png",
    inactiveIcon: "/icons/stockzeo-pixel/sidebar-admin.png",
    label: "Admin",
    section: "admin",
  },
];

export default async function AppSidebar({
  current,
  guestMode = false,
  requireAuth = false,
  showAdmin = false,
}: {
  current: SidebarSection;
  guestMode?: boolean;
  requireAuth?: boolean;
  showAdmin?: boolean;
}) {
  let canShowAdmin = showAdmin;

  if (!canShowAdmin && !guestMode && !requireAuth && hasSupabaseConfig()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile } = await supabase
        .from("users")
        .select("role")
        .eq("auth_user_id", user.id)
        .maybeSingle();

      canShowAdmin = profile?.role === "admin";
    }
  }

  const getHref = (href: string, section: SidebarSection) => {
    if (guestMode) {
      if (section === "dashboard") return "/";
      if (section === "trade") return href;
      return `/login?next=${encodeURIComponent(href)}`;
    }

    if (!requireAuth) {
      return href;
    }

    return section === "dashboard" ? "/" : `/login?next=${encodeURIComponent(href)}`;
  };
  const visibleSidebarItems = sidebarItems.filter(
    (item) => item.section !== "admin" || canShowAdmin
  );

  return (
    <>
      <aside className="hidden min-h-screen self-start border-r border-white/10 bg-white/[0.04] p-6 lg:sticky lg:top-0 lg:block">
        <Link className="block" href={guestMode || requireAuth ? "/" : "/dashboard"}>
          <StockzeoLogo className="w-32" priority />
        </Link>
        <nav className="mt-8 space-y-3 text-sm font-bold text-zinc-400">
          {visibleSidebarItems.map((item) => {
            const isActive = item.section === current;

            return (
              <Link
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 transition ${
                  isActive
                    ? "bg-white/10 text-white"
                    : "hover:bg-white/10 hover:text-white"
                }`}
                href={getHref(item.href, item.section)}
                key={item.section}
                prefetch={false}
              >
                <Image
                  alt=""
                  aria-hidden="true"
                  className={`h-8 w-8 object-contain [image-rendering:pixelated] ${
                    isActive ? "opacity-100" : "opacity-80"
                  }`}
                  height={32}
                  src={isActive ? item.activeIcon : item.inactiveIcon}
                  unoptimized
                  width={32}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#07101f]/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-18px_40px_rgba(0,0,0,0.35)] backdrop-blur lg:hidden">
        <div className="mx-auto flex w-full min-w-0 max-w-2xl gap-1 overflow-x-auto [contain:inline-size]">
          {visibleSidebarItems.map((item) => {
              const isActive = item.section === current;

              return (
                <Link
                  aria-current={isActive ? "page" : undefined}
                  aria-label={item.label}
                  className={`flex min-h-16 min-w-[72px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 text-[10px] font-black transition ${
                    isActive ? "bg-white/10 text-white" : "text-white/68"
                  }`}
                  href={getHref(item.href, item.section)}
                  key={`mobile-${item.section}`}
                  prefetch={false}
                >
                  <Image
                    alt=""
                    aria-hidden="true"
                    className="h-8 w-8 object-contain [image-rendering:pixelated]"
                    height={32}
                    src={isActive ? item.activeIcon : item.inactiveIcon}
                    unoptimized
                    width={32}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
        </div>
      </nav>
    </>
  );
}
