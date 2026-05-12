import logo from "@/images/logo.png";
import Image from "next/image";
import Link from "next/link";

const footerLinks = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/trade", label: "Trade" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/disclaimer", label: "Disclaimer" },
];

export default function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#08111f] text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-10 sm:px-8 lg:grid-cols-[1.2fr_1fr] lg:px-10">
        <div className="max-w-xl">
          <Link className="inline-flex items-center gap-4" href="/dashboard">
            <Image alt="StockZeo" className="h-auto w-36" src={logo} />
          </Link>
          <p className="mt-4 text-sm font-semibold leading-6 text-zinc-400">
            StockZeo is a paper-trading workspace for learning, testing, and
            tracking ideas with discipline.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4 text-sm font-bold text-zinc-300">
            <a
              className="transition hover:text-white"
              href="https://armaanare.com"
              rel="noreferrer"
              target="_blank"
            >
              Made by Armaan Arellano
            </a>
            <span className="text-zinc-600">|</span>
            <p className="text-zinc-500">
              Educational use only. Not investment advice.
            </p>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-300">
              Navigate
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {footerLinks.map((link) => (
                <Link
                  className="rounded-full border border-white/10 px-4 py-2 text-sm font-bold text-zinc-300 transition hover:border-white/20 hover:bg-white/5 hover:text-white"
                  href={link.href}
                  key={link.href}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-300">
              Legal
            </p>
            <div className="mt-4 space-y-2 text-sm font-semibold text-zinc-400">
              <p>Paper trading only. No live brokerage execution.</p>
              <p>Market data may be delayed, cached, or provider-limited.</p>
              <p>Copyright {new Date().getFullYear()} StockZeo.</p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
