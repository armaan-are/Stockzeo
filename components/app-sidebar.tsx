import logo from "@/images/logo.png";
import challengesIcon from "@/images/icons/challenges_icon.png";
import dashboardIcon from "@/images/icons/dashboard_icon.png";
import portfolioIcon from "@/images/icons/portfolio_icon.png";
import settingsIcon from "@/images/icons/settings_icon.png";
import tradeIcon from "@/images/icons/trade_icon.png";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";

type SidebarSection =
  | "challenges"
  | "dashboard"
  | "friends"
  | "portfolio"
  | "settings"
  | "trade";

type SidebarItem = {
  href: string;
  icon: StaticImageData;
  label: string;
  section: SidebarSection;
};

const sidebarItems: SidebarItem[] = [
  {
    href: "/dashboard",
    icon: dashboardIcon,
    label: "Dashboard",
    section: "dashboard",
  },
  {
    href: "/trade",
    icon: tradeIcon,
    label: "Trade",
    section: "trade",
  },
  {
    href: "/challenges",
    icon: challengesIcon,
    label: "Challenges",
    section: "challenges",
  },
  {
    href: "/friends",
    icon: challengesIcon,
    label: "Friends",
    section: "friends",
  },
  {
    href: "/account",
    icon: portfolioIcon,
    label: "Account",
    section: "portfolio",
  },
  {
    href: "/settings",
    icon: settingsIcon,
    label: "Settings",
    section: "settings",
  },
];

export default function AppSidebar({
  current,
}: {
  current: SidebarSection;
}) {
  return (
    <aside className="hidden h-screen overflow-y-auto overscroll-contain border-r border-white/10 bg-white/[0.04] p-6 lg:sticky lg:top-0 lg:block">
      <Link className="block" href="/dashboard">
        <Image alt="StockZeo" className="h-auto w-32" priority src={logo} />
      </Link>
      <nav className="mt-8 space-y-3 text-sm font-bold text-zinc-400">
        {sidebarItems.map((item) => {
          const isActive = item.section === current;

          return (
            <Link
              className={`flex items-center gap-3 rounded-xl px-4 py-3 transition ${
                isActive
                  ? "bg-white/10 text-white"
                  : "hover:bg-white/10 hover:text-white"
              }`}
              href={item.href}
              key={item.section}
            >
              <Image
                alt=""
                aria-hidden="true"
                className={`h-5 w-5 object-contain ${
                  isActive ? "opacity-100" : "opacity-70"
                }`}
                src={item.icon}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
