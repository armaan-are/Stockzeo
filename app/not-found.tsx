import { ContentContainer } from "@/components/content-container";
import logo from "@/images/logo.png";
import Image from "next/image";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#101b2d] text-white">
      <ContentContainer className="flex min-h-screen flex-col py-7" width="marketing">
        <header className="flex items-center justify-between gap-5">
          <Link href="/">
            <Image alt="StockZeo" className="h-auto w-40" priority src={logo} />
          </Link>
          <Link className="text-sm font-extrabold text-white/70 transition hover:text-white" href="/support">
            Support
          </Link>
        </header>
        <div className="grid flex-1 gap-10 py-20 lg:grid-cols-[1fr_420px] lg:items-center">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.18em] text-emerald-200">
              404
            </p>
            <h1 className="mt-4 max-w-3xl text-5xl font-extrabold leading-[1.04] sm:text-6xl">
              This page is off the board.
            </h1>
            <p className="mt-5 max-w-xl text-lg font-semibold leading-8 text-white/68">
              The route may have moved, or the page has not shipped yet. Head
              back to the product homepage or open the support center.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link className="rounded-md bg-[#20c997] px-5 py-3 text-sm font-extrabold text-[#07130f]" href="/">
                Home
              </Link>
              <Link className="rounded-md border border-white/15 px-5 py-3 text-sm font-extrabold text-white" href="/support">
                Support
              </Link>
            </div>
          </div>
          <div className="rounded-md border border-white/10 bg-white/[0.04] p-5">
            <div className="grid aspect-[4/3] place-items-center rounded-md bg-[#0b1424]">
              <div className="w-4/5 space-y-4">
                <div className="h-3 w-3/4 rounded-full bg-emerald-300" />
                <div className="h-3 w-full rounded-full bg-white/20" />
                <div className="h-3 w-2/3 rounded-full bg-white/14" />
                <div className="grid grid-cols-3 gap-3 pt-5">
                  <span className="h-16 rounded-md bg-white/[0.06]" />
                  <span className="h-16 rounded-md bg-[#579EBF]/35" />
                  <span className="h-16 rounded-md bg-white/[0.06]" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </ContentContainer>
    </main>
  );
}
