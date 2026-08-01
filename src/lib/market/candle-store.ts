import {
  persistStoredCandles,
  persistStoredCandleCoverage,
  readStoredCandles,
  readStoredCandleCoverage,
  type StoredMarketCandle,
} from "./cache.ts";

export type CachedCandleInterval = "1m" | "1h" | "1d";

export async function readThroughStoredCandleRange({
  fetchMissing,
  from,
  interval,
  symbol,
  to,
}: {
  fetchMissing: (range: { from: number; to: number }) => Promise<StoredMarketCandle[]>;
  from: number;
  interval: CachedCandleInterval;
  symbol: string;
  to: number;
}) {
  const intervalSeconds =
    interval === "1m" ? 60 : interval === "1h" ? 60 * 60 : 24 * 60 * 60;
  const alignedFrom = Math.floor(from / intervalSeconds) * intervalSeconds;
  const completedTo = Math.floor(to / intervalSeconds) * intervalSeconds;
  const [storedCandles, storedCoverage] = await Promise.all([
    readStoredCandles({
      from: alignedFrom,
      interval,
      symbol,
      to: completedTo,
    }),
    readStoredCandleCoverage({ interval, symbol }),
  ]);

  if (storedCandles === null || storedCoverage === null) {
    return null;
  }

  const missingRanges = storedCoverage
    ? [
        alignedFrom < storedCoverage.from
          ? { from: alignedFrom, to: Math.min(storedCoverage.from, completedTo) }
          : null,
        completedTo > storedCoverage.to
          ? { from: Math.max(alignedFrom, storedCoverage.to), to: completedTo }
          : null,
      ].filter(
        (range): range is { from: number; to: number } =>
          range !== null && range.from < range.to
      )
    : [{ from: alignedFrom, to: completedTo }];
  const fetchedRangeResults = await Promise.allSettled(
    missingRanges.map(async (range) => ({
      candles: await fetchMissing(range),
      range,
    }))
  );
  const fetchedRanges = fetchedRangeResults.flatMap((result) =>
    result.status === "fulfilled" ? [result.value] : []
  );

  await Promise.all([
    persistStoredCandles({
      candles: fetchedRanges
        .flatMap((result) => result.candles)
        .filter((candle) => candle.time < completedTo),
      interval,
      symbol,
    }),
    ...fetchedRanges.map((result) =>
      persistStoredCandleCoverage({
        from: result.range.from,
        interval,
        symbol,
        to: result.range.to,
      })
    ),
  ]);

  return [...storedCandles, ...fetchedRanges.flatMap((result) => result.candles)]
    .filter((candle) => candle.time >= from && candle.time < completedTo)
    .sort((left, right) => left.time - right.time)
    .filter(
      (candle, index, candles) =>
        index === 0 || candle.time !== candles[index - 1].time
    );
}
