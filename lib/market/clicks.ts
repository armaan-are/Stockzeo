import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

type ClickLedger = {
  clicks: Record<
    string,
    {
      count: number;
      lastClickedAt: string;
    }
  >;
  version: number;
};

const CLICK_LEDGER_PATH = path.join(os.tmpdir(), "stockzeo-market-clicks.json");
const EMPTY_LEDGER: ClickLedger = { clicks: {}, version: 1 };

let writeQueue = Promise.resolve();

function cleanSymbol(symbol: string) {
  return symbol.trim().toUpperCase().replace(/[^A-Z0-9.-]/g, "");
}

async function readLedger() {
  try {
    const raw = await readFile(CLICK_LEDGER_PATH, "utf8");
    const parsed = JSON.parse(raw) as ClickLedger;
    return parsed.version === 1 && parsed.clicks ? parsed : EMPTY_LEDGER;
  } catch {
    return EMPTY_LEDGER;
  }
}

async function persistLedger(ledger: ClickLedger) {
  await mkdir(path.dirname(CLICK_LEDGER_PATH), { recursive: true });
  await writeFile(CLICK_LEDGER_PATH, JSON.stringify(ledger), "utf8");
}

export async function recordStockClick(symbol: string) {
  const ticker = cleanSymbol(symbol);

  if (!ticker) {
    return;
  }

  writeQueue = writeQueue.then(async () => {
    const ledger = await readLedger();
    const existing = ledger.clicks[ticker];

    ledger.clicks[ticker] = {
      count: (existing?.count ?? 0) + 1,
      lastClickedAt: new Date().toISOString(),
    };

    await persistLedger(ledger);
  });

  await writeQueue;
}

export async function getMostClickedSymbols(limit = 8) {
  const ledger = await readLedger();

  return Object.entries(ledger.clicks)
    .sort((left, right) => {
      if (right[1].count !== left[1].count) {
        return right[1].count - left[1].count;
      }

      return right[1].lastClickedAt.localeCompare(left[1].lastClickedAt);
    })
    .slice(0, limit)
    .map(([symbol, stats]) => ({
      clickCount: stats.count,
      lastClickedAt: stats.lastClickedAt,
      symbol,
    }));
}
