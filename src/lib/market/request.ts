export const MAX_MARKET_SYMBOL_LENGTH = 15;
export const MAX_CUSTOM_MARKET_DAYS = 3650;

export type MarketRange = {
  days: number;
  to?: number;
  useIpoDate?: boolean;
};

const FIXED_RANGES: Record<string, number> = {
  "1d": 1,
  "5d": 5,
  "1w": 7,
  "1m": 30,
  "3m": 90,
  "6m": 180,
  "1y": 365,
  "2y": 730,
  "5y": 1825,
  "10y": 3650,
  all: 22000,
};

export function normalizeMarketSymbol(value: string | null | undefined) {
  const symbol = value?.trim().toUpperCase() ?? "";

  if (
    !symbol ||
    symbol.length > MAX_MARKET_SYMBOL_LENGTH ||
    !/^[A-Z0-9][A-Z0-9.-]*$/.test(symbol) ||
    symbol.includes("..") ||
    symbol.includes("--")
  ) {
    return null;
  }

  return symbol;
}

export function parseMarketRange(
  searchParams: URLSearchParams,
  now = Date.now()
): MarketRange | null {
  const range = searchParams.get("range") || "6m";

  if (range === "custom") {
    return parseCustomRange(searchParams, now);
  }

  if (range === "ytd") {
    const current = new Date(now);
    const yearStart = Date.UTC(current.getUTCFullYear(), 0, 1);
    return {
      days: Math.max(1, Math.ceil((now - yearStart) / 86_400_000)),
    };
  }

  const days = FIXED_RANGES[range];

  if (!days) return null;

  return { days, useIpoDate: range === "all" };
}

function parseCustomRange(searchParams: URLSearchParams, now: number) {
  const from = parseDateOnly(searchParams.get("from"), false);
  const requestedTo = parseDateOnly(searchParams.get("to"), true);
  const to = requestedTo === null ? now : Math.min(requestedTo, now);

  if (from === null || to <= from || from > now) {
    return null;
  }

  const days = Math.max(1, Math.ceil((to - from) / 86_400_000));

  if (days > MAX_CUSTOM_MARKET_DAYS) {
    return null;
  }

  return { days, to: Math.floor(to / 1000) };
}

function parseDateOnly(value: string | null, endOfDay: boolean) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const [year, month, day] = value.split("-").map(Number);
  const timestamp = Date.UTC(
    year,
    month - 1,
    day,
    endOfDay ? 23 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 59 : 0
  );
  const parsed = new Date(timestamp);

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return timestamp;
}
