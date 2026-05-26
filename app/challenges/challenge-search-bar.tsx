"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type ChallengeResult = {
  description: string | null;
  id: number;
  kind?: "competition" | "goal" | null;
  scope?: "campus" | "global" | null;
  slug: string | null;
  starting_cash: number | null;
  subtitle: string | null;
  title: string | null;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    maximumFractionDigits: 0,
    style: "currency",
  }).format(value);
}

export default function ChallengeSearchBar({
  className = "",
}: {
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ChallengeResult[]>([]);

  useEffect(() => {
    let ignore = false;

    async function search() {
      if (query.trim().length < 2) {
        setResults([]);
        return;
      }

      const response = await fetch(
        `/api/challenges/search?q=${encodeURIComponent(query)}`
      );
      const data = (await response.json()) as {
        results?: ChallengeResult[];
      };

      if (!ignore) {
        setResults(response.ok ? data.results ?? [] : []);
      }
    }

    const timeout = window.setTimeout(search, 250);

    return () => {
      ignore = true;
      window.clearTimeout(timeout);
    };
  }, [query]);

  return (
    <div className={`relative max-w-3xl ${className}`.trim()}>
      <input
        className="w-full border-b border-white/20 bg-transparent px-0 py-4 text-xl font-bold outline-none transition placeholder:text-zinc-600 focus:border-emerald-300"
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search challenges"
        value={query}
      />
      {results.length ? (
        <div className="absolute left-0 right-0 top-full z-20 bg-[#0B1426] shadow-2xl">
          {results.map((challenge) => (
            <Link
              className="flex items-center justify-between gap-4 px-4 py-3 transition hover:bg-white/[0.06]"
              href={challenge.slug ? `/challenges/${challenge.slug}` : "/challenges"}
              key={challenge.id}
            >
              <span className="min-w-0">
                <span className="block truncate font-bold">
                  {challenge.title || "Challenge"}
                </span>
                <span className="block truncate text-xs font-semibold text-zinc-500">
                  {challenge.kind === "competition"
                    ? `${challenge.scope === "campus" ? "Campus private" : "Global"} live competition`
                    : challenge.subtitle || challenge.description || "Goal challenge"}
                </span>
              </span>
              <span className="shrink-0 text-xs font-bold text-emerald-300">
                {formatCurrency(Number(challenge.starting_cash ?? 100))}
              </span>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
