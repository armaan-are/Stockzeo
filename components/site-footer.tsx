import { ContentContainer } from "@/components/content-container";
import logo from "@/images/logo.png";
import Image from "next/image";
import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#08111f] text-white">
      <ContentContainer className="grid gap-10 py-10 lg:grid-cols-[1.2fr_1fr]" width="marketing">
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
              Support
            </p>
            <div className="mt-4 space-y-2 text-sm font-semibold text-zinc-400">
              <Link className="block transition hover:text-white" href="/about">
                About Stockzeo
              </Link>
              <Link className="block transition hover:text-white" href="/support">
                Support Docs
              </Link>
              <Link className="block transition hover:text-white" href="/support/trading/market-data">
                Market data disclaimer
              </Link>
            </div>
          </div>

          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-300">
              Legal
            </p>
            <div className="mt-4 space-y-2 text-sm font-semibold text-zinc-400">
              <Link className="block transition hover:text-white" href="/support/trust/privacy-policy">
                Privacy Policy
              </Link>
              <Link className="block transition hover:text-white" href="/support/trust/terms-of-use">
                Terms of Use
              </Link>
              <p>Paper trading only. No live brokerage execution.</p>
              <p>Copyright {new Date().getFullYear()} StockZeo.</p>
            </div>
          </div>
        </div>
      </ContentContainer>
    </footer>
  );
}
