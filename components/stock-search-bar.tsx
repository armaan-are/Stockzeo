"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type SearchResult = {
  description: string;
  displaySymbol: string;
  symbol: string;
  type: string;
};

export default function StockSearchBar({
  className = "",
  getHref = (symbol) => `/trade/${symbol}`,
  inputClassName = "",
  placeholder = "Search stocks by ticker or company",
}: {
  className?: string;
  getHref?: (symbol: string) => string;
  inputClassName?: string;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);

  useEffect(() => {
    let ignore = false;

    async function search() {
      if (query.trim().length < 2) {
        setResults([]);
        return;
      }

      const response = await fetch(
        `/api/market/search?q=${encodeURIComponent(query)}`
      );
      const data = (await response.json()) as { results?: SearchResult[] };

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
        className={`w-full border-b border-white/20 bg-transparent px-0 py-4 text-xl font-bold outline-none transition placeholder:text-zinc-600 focus:border-emerald-300 ${inputClassName}`.trim()}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={placeholder}
        value={query}
      />
      {results.length ? (
        <div className="absolute left-0 right-0 top-full z-20 bg-[#0B1426] shadow-2xl">
          {results.slice(0, 7).map((result) => (
            <Link
              className="flex items-center justify-between px-4 py-3 transition hover:bg-white/[0.06]"
              href={getHref(result.symbol)}
              key={`${result.symbol}-${result.description}`}
            >
              <span>
                <span className="block font-bold">
                  {result.displaySymbol || result.symbol}
                </span>
                <span className="text-xs font-semibold text-zinc-500">
                  {result.description}
                </span>
              </span>
              <span className="text-xs font-bold text-zinc-500">
                {result.type}
              </span>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
