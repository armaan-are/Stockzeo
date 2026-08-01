import assert from "node:assert/strict";
import test from "node:test";
import { evaluateGoalRule } from "../src/lib/challenges/goals.ts";

function sale(symbol: string, profit: number) {
  return {
    realized_gain_loss: profit,
    side: "sell",
    symbol,
    total_amount: 100,
  };
}

test("completes a realized-profit goal only after the target sale profit", () => {
  assert.equal(evaluateGoalRule({ minProfit: 100 }, [sale("SOFI", 99)]).completed, false);
  assert.equal(evaluateGoalRule({ minProfit: 100 }, [sale("SOFI", 101)]).completed, true);
});

test("enforces clean-sheet, closed-position, and small-buy restrictions", () => {
  const cleanTrades = [
    { realized_gain_loss: null, side: "buy", symbol: "AAPL", total_amount: 50 },
    sale("AAPL", 5),
    sale("MSFT", 5),
    sale("NVDA", 5),
  ];
  const rule = {
    maxBuyAmount: 50,
    minProfit: 15,
    minProfitableSales: 3,
    requireClosed: true,
    requireNoLoss: true,
  };

  assert.equal(evaluateGoalRule(rule, cleanTrades, 0).completed, true);
  assert.equal(evaluateGoalRule(rule, [...cleanTrades, sale("AAPL", -1)], 0).completed, false);
  assert.equal(evaluateGoalRule(rule, cleanTrades, 1).completed, false);
});

test("requires profitable sales from each balanced-basket category", () => {
  const rule = {
    minProfit: 25,
    requiredGroups: [["SPY", "QQQ"], ["AAPL", "MSFT"], ["KO", "PEP"]],
  };

  assert.equal(
    evaluateGoalRule(rule, [sale("SPY", 10), sale("AAPL", 10), sale("KO", 5)])
      .completed,
    true
  );
  assert.equal(
    evaluateGoalRule(rule, [sale("SPY", 10), sale("AAPL", 10), sale("NVDA", 10)])
      .completed,
    false
  );
});
