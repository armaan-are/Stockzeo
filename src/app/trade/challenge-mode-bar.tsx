import { ContentContainer } from "@/components/content-container";
import Link from "next/link";

export default function ChallengeModeBar({
  challengeSlug,
  challengeTitle,
  exitHref = "/trade",
}: {
  challengeSlug: string;
  challengeTitle?: string;
  exitHref?: string;
}) {
  return (
    <section className="sticky top-0 z-30 bg-[#22c55e] py-4 text-black shadow-2xl shadow-[#22c55e]/30">
      <ContentContainer className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-black/60">
            You are in the challenge
          </p>
          <p className="mt-1 text-lg font-black">
            {challengeTitle || "Challenge mode"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            className="rounded-full bg-black px-5 py-3 text-sm font-black text-[#22c55e] transition hover:bg-zinc-900"
            href={`/challenges/${challengeSlug}`}
          >
            Open challenge
          </Link>
          <Link
            className="rounded-full bg-[#22c55e]/20 px-5 py-3 text-sm font-black text-black transition hover:brightness-110/30"
            href={exitHref}
          >
            Exit
          </Link>
        </div>
      </ContentContainer>
    </section>
  );
}
