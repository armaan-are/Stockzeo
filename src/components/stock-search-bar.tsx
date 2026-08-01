"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { trackProductEvent } from "@/lib/analytics/events";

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
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const listboxId = useId();
  const router = useRouter();

  useEffect(() => {
    let ignore = false;

    async function search() {
      if (query.trim().length < 2) {
        setResults([]);
        setActiveIndex(-1);
        setError("");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError("");
      try {
        const response = await fetch(
          `/api/market/search?q=${encodeURIComponent(query)}`
        );
        const data = (await response.json()) as { error?: string; results?: SearchResult[] };

        if (!ignore) {
          setIsLoading(false);
          setResults(response.ok ? data.results ?? [] : []);
          setActiveIndex(-1);
          if (!response.ok) setError(data.error ?? "Search is temporarily unavailable.");
        }
      } catch {
        if (!ignore) {
          setIsLoading(false);
          setResults([]);
          setError("Search could not be reached. Check your connection and try again.");
        }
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
        aria-activedescendant={activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined}
        aria-autocomplete="list"
        aria-controls={listboxId}
        aria-expanded={results.length > 0}
        className={`w-full border-b border-white/20 bg-transparent px-0 py-4 text-xl font-bold outline-none transition placeholder:text-zinc-600 focus:border-[#22c55e] ${inputClassName}`.trim()}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && results.length) {
            event.preventDefault();
            setActiveIndex((index) => Math.min(results.length - 1, index + 1));
          } else if (event.key === "ArrowUp" && results.length) {
            event.preventDefault();
            setActiveIndex((index) => Math.max(0, index - 1));
          } else if (event.key === "Enter" && activeIndex >= 0) {
            event.preventDefault();
            const result = results[activeIndex];
            trackProductEvent("stock_search_completed", { source: "keyboard" });
            router.push(getHref(result.symbol));
          } else if (event.key === "Escape") {
            setResults([]);
            setActiveIndex(-1);
          }
        }}
        placeholder={placeholder}
        role="combobox"
        type="search"
        value={query}
      />
      {results.length ? (
        <div className="absolute left-0 right-0 top-full z-20 bg-[#0B1426] shadow-2xl" id={listboxId} role="listbox">
          {results.slice(0, 7).map((result, index) => (
            <Link
              aria-selected={activeIndex === index}
              className={`flex items-center justify-between px-4 py-3 transition hover:bg-white/[0.06] ${activeIndex === index ? "bg-white/[0.08]" : ""}`}
              href={getHref(result.symbol)}
              id={`${listboxId}-${index}`}
              key={`${result.symbol}-${result.description}`}
              onClick={() => trackProductEvent("stock_search_completed", { source: "pointer" })}
              role="option"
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
      <p aria-live="polite" className="mt-2 min-h-5 text-xs font-semibold text-zinc-500">
        {isLoading
          ? "Searching stocks…"
          : error
            ? error
            : query.trim().length >= 2 && !results.length
              ? "No matching stocks found."
              : ""}
      </p>
    </div>
  );
}
