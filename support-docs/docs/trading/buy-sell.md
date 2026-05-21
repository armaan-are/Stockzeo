---
id: buy-sell
title: Buying and Selling Stocks
---

Stockzeo MVP supports market-only paper orders.

## Buying

When you submit a buy, the server fetches the current quote, calculates the order amount, validates available cash, updates holdings, inserts a trade, updates the portfolio, and writes a history snapshot.

## Selling

When you submit a sell, the server validates share ownership before reducing or closing the holding. Profitable sales may unlock achievements.

## What the frontend cannot decide

The frontend does not decide execution price. Submitted prices are ignored because the backend fetches its own quote.

