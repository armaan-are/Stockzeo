import {
  NVDA_HOURLY_BARS,
  NVDA_MARKET_DATA_METADATA,
  NVDA_MINUTE_BARS,
  type NvdaMarketBar,
} from "./generated/nvda-market-data.ts";
import { NVDA_DEMO_SNAPSHOT } from "./generated/nvda-demo-snapshot.ts";

export const NVDA_DEMO_QUANTITY = 4;

const DAY_MS = 86_400_000;
const DEMO_CASH = roundMoney(
  1000 - NVDA_DEMO_QUANTITY * NVDA_DEMO_SNAPSHOT.purchasePrice
);

export type NvdaDemoChartPoint = {
  timestamp: number;
  value: number;
};

type NvdaDemoChartRange =
  | "1d"
  | "5d"
  | "1w"
  | "1m"
  | "3m"
  | "6m"
  | "ytd"
  | "1y"
  | "2y"
  | "5y"
  | "10y"
  | "all"
  | "custom";

export function getNvdaDemoChartPoints(
  range: NvdaDemoChartRange,
  customFrom = "",
  customTo = ""
): NvdaDemoChartPoint[] {
  const bars = selectBars(range, customFrom);
  const filtered = filterBars(bars, range, customFrom, customTo);

  return filtered.map((bar) => ({
    timestamp: bar[0],
    value: roundMoney(DEMO_CASH + NVDA_DEMO_QUANTITY * bar[4]),
  }));
}

export function isUntouchedNvdaDemoPortfolio(state: {
  sequence: number;
  trades: readonly { clientOrderId: string }[];
}) {
  return (
    state.sequence === 1 &&
    state.trades.length === 1 &&
    state.trades[0]?.clientOrderId === "stockzeo-demo-nvda"
  );
}

export { NVDA_MARKET_DATA_METADATA };

function selectBars(range: NvdaDemoChartRange, customFrom: string) {
  if (range === "custom") {
    return customFrom >= NVDA_MARKET_DATA_METADATA.minute.requestedStart
      ? NVDA_MINUTE_BARS
      : NVDA_HOURLY_BARS;
  }

  return ["1d", "5d", "1w", "1m"].includes(range)
    ? NVDA_MINUTE_BARS
    : NVDA_HOURLY_BARS;
}

function filterBars(
  bars: readonly NvdaMarketBar[],
  range: NvdaDemoChartRange,
  customFrom: string,
  customTo: string
) {
  if (
    !bars.length ||
    !["1d", "5d", "1w", "1m", "custom"].includes(range)
  ) {
    return bars;
  }

  if (range === "custom") {
    const from = customFrom ? Date.parse(`${customFrom}T00:00:00Z`) : 0;
    const to = customTo
      ? Date.parse(`${customTo}T23:59:59.999Z`)
      : Number.POSITIVE_INFINITY;
    return bars.filter((bar) => bar[0] >= from && bar[0] <= to);
  }

  const days =
    range === "1d"
      ? 1
      : range === "5d"
        ? 5
        : range === "1w"
          ? 7
          : range === "1m"
            ? 30
            : 90;
  const latest = bars.at(-1)?.[0] ?? 0;
  const cutoff = latest - days * DAY_MS;
  return bars.filter((bar) => bar[0] > cutoff);
}

function roundMoney(value: number) {
  return Number(value.toFixed(2));
}
