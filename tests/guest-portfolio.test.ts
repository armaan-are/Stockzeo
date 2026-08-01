import assert from "node:assert/strict";
import test from "node:test";

import {
  createGuestPortfolio,
  executeGuestMarketOrder,
  getGuestPortfolioMetrics,
  normalizeGuestPortfolio,
} from "../src/lib/guest/portfolio.ts";

const guestId = "550e8400-e29b-41d4-a716-446655440000";

test("guest portfolios start with a static three-month NVIDIA position", () => {
  const initial = createGuestPortfolio(guestId, new Date("2026-08-01T14:00:00Z"));
  const nvidia = initial.holdings.find((holding) => holding.symbol === "NVDA");

  assert.equal(initial.cashBalance, 194.88);
  assert.equal(initial.history.length, 63);
  assert.equal(initial.history[0]?.recordedOn, "2026-05-01");
  assert.equal(initial.history.at(-1)?.recordedOn, "2026-07-31");
  assert.equal(nvidia?.quantity, 4);
  assert.equal(nvidia?.averageCost, 201.28);
  assert.equal(nvidia?.currentPrice, 200.81);
  assert.equal(getGuestPortfolioMetrics(initial).accountValue, 998.12);
});

test("guest portfolios execute additional server-priced buys", () => {
  const initial = createGuestPortfolio(guestId, new Date("2026-07-31T14:00:00Z"));
  const result = executeGuestMarketOrder(
    initial,
    {
      clientOrderId: "guest-order-0001",
      companyName: "Example Incorporated",
      dailyChangePercent: 1.25,
      orderMode: "dollars",
      requestedAmount: 100,
      side: "buy",
      symbol: "EXMPL",
    },
    { price: 25, symbol: "EXMPL" },
    new Date("2026-07-31T14:01:00Z")
  );

  const holding = result.state.holdings.find((item) => item.symbol === "EXMPL");

  assert.equal(result.state.cashBalance, 94.88);
  assert.equal(holding?.quantity, 4);
  assert.equal(result.execution.price, 25);
  assert.equal(getGuestPortfolioMetrics(result.state).accountValue, 998.12);
});

test("guest sales enforce ownership and calculate realized gains", () => {
  const initial = createGuestPortfolio(guestId, new Date("2026-07-31T14:00:00Z"));
  const bought = executeGuestMarketOrder(
    initial,
    {
      clientOrderId: "guest-order-0002",
      companyName: "Example Incorporated",
      dailyChangePercent: 0,
      orderMode: "shares",
      requestedAmount: 2,
      side: "buy",
      symbol: "EXMPL",
    },
    { price: 20, symbol: "EXMPL" }
  ).state;
  const sold = executeGuestMarketOrder(
    bought,
    {
      clientOrderId: "guest-order-0003",
      companyName: "Example Incorporated",
      dailyChangePercent: 2,
      orderMode: "shares",
      requestedAmount: 1,
      side: "sell",
      symbol: "EXMPL",
    },
    { price: 25, symbol: "EXMPL" }
  ).state;

  assert.equal(sold.cashBalance, 179.88);
  assert.equal(sold.realizedGainLoss, 5);
  assert.equal(sold.holdings[0].quantity, 1);
  assert.throws(
    () =>
      executeGuestMarketOrder(
        sold,
        {
          clientOrderId: "guest-order-0004",
          companyName: "Example Incorporated",
          dailyChangePercent: 2,
          orderMode: "shares",
          requestedAmount: 2,
          side: "sell",
          symbol: "EXMPL",
        },
        { price: 25, symbol: "EXMPL" }
      ),
    /Insufficient share ownership/
  );
});

test("guest order ids are idempotent and cannot be reused for another order", () => {
  const initial = createGuestPortfolio(guestId);
  const order = {
    clientOrderId: "guest-order-0005",
    companyName: "Example Incorporated",
    dailyChangePercent: 0,
    orderMode: "dollars" as const,
    requestedAmount: 100,
    side: "buy" as const,
    symbol: "EXMPL",
  };
  const first = executeGuestMarketOrder(initial, order, {
    price: 10,
    symbol: "EXMPL",
  });
  const replay = executeGuestMarketOrder(first.state, order, {
    price: 11,
    symbol: "EXMPL",
  });

  assert.equal(replay.execution.replayed, true);
  assert.equal(replay.state.sequence, first.state.sequence);
  assert.throws(
    () =>
      executeGuestMarketOrder(
        first.state,
        { ...order, requestedAmount: 200 },
        { price: 10, symbol: "EXMPL" }
      ),
    /already used/
  );
});

test("guest state normalization rejects duplicate holdings and malformed data", () => {
  const initial = createGuestPortfolio(guestId);
  assert.throws(() => normalizeGuestPortfolio({ ...initial, cashBalance: -1 }));
  assert.throws(() =>
    normalizeGuestPortfolio({
      ...initial,
      holdings: [
        {
          averageCost: 10,
          companyName: "Example",
          currentPrice: 10,
          dailyChangePercent: 0,
          quantity: 1,
          symbol: "EXMPL",
        },
        {
          averageCost: 10,
          companyName: "Example",
          currentPrice: 10,
          dailyChangePercent: 0,
          quantity: 1,
          symbol: "EXMPL",
        },
      ],
    })
  );
});
