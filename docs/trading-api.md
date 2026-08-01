# Stockzeo Trading API

Stockzeo keeps all trading mutations server-side. Client code can request an order, but the server obtains the current provider quote before it writes holdings, trades, portfolio totals, or portfolio history.

## Balance Model

Stockzeo tracks cash and invested portfolio value separately:

- `cash_balance` is buying power and is changed by paper trades or virtual-cash additions.
- `total_value` is the invested portfolio balance, calculated from holdings after trades.
- `net_contributions` is the cumulative virtual cash added after the starter bankroll.
- Total account value is displayed as cash plus invested portfolio value.
- Contribution-adjusted gain is `cash_balance + total_value - starting_balance - net_contributions`.
- `portfolio_history` stores `cash_balance`, invested `total_value`, and `net_contributions` for the current day.
- New accounts start with `1000` in paper cash and `0` invested portfolio balance.

## Market Data Cache

Provider data is read through `src/lib/market/cache.ts`. In production it persists
provider responses in the server-only `market_data_cache` Supabase table. A
database refresh claim lets only one request refill an expired symbol/range
entry; other users read that same cached result instead of each polling Yahoo
or Finnhub independently.

Quotes use a short TTL so order validation stays current. The dashboard uses
shared one-minute candles over the trailing 24 hours for `1D` performance and
hourly candles over the trailing 120 or 168 hours for `5D` and `1W`. `1M`,
`3M`, and `1YR` use shared daily candles.
One-minute series and dashboard display quotes are refreshed at most once
every five minutes globally, while longer-lived provider payloads use longer
TTLs and stale fallback behavior.
Completed minute, hourly, and daily bars are permanently upserted into
`market_price_candles`; `market_candle_coverage` records ranges already
checked, including closed-market gaps. A later user requesting an overlapping
chart reads those saved bars and causes only an uncovered tail or expanded
prefix to be requested from the provider.
When the regular market is closed, chart series hold their last verified value
flat; weekend and U.S. market-holiday closures are identified in the dashboard.
The market cache tables are RLS-protected with no browser-accessible policy.
Only the app server's Supabase service-role client can claim or write provider
data, so cached prices cannot be injected by an authenticated frontend.

## Environment

Required for market data:

```bash
FINNHUB_API_KEY=your_finnhub_key
SUPABASE_SERVICE_ROLE_KEY=your_server_only_supabase_service_role_key
```

`FINNHUB_API_KEY` is server-only. The app intentionally rejects a `NEXT_PUBLIC_FINNHUB_API_KEY`; never expose market-data or Supabase service credentials with a `NEXT_PUBLIC_` name or in browser code.

## API Routes

### `GET /api/market/search?q=AAPL`

Returns up to 12 Finnhub symbol matches.

Response:

```json
{
  "results": [
    {
      "description": "APPLE INC",
      "displaySymbol": "AAPL",
      "symbol": "AAPL",
      "type": "Common Stock"
    }
  ]
}
```

### `GET /api/market/stocks/:symbol`

Returns quote, company profile, range-appropriate candles, and recent company news.
Historical candles are read from the shared Supabase candle store first and
only missing ranges are requested from the provider. If historical prices are
unavailable, the route returns no candle series rather than fabricating chart
points from a current quote.

### `GET /api/market/trending`

Returns Stockzeo's internally tracked discovery symbols enriched with provider
quote/profile data. The complete result is computed once per New York calendar
day and shared across all users and dashboard/trade views. The tracked source
list lives in `src/lib/market/trending.ts`.

### `GET /api/market/news`

Returns broad market news for the `/trade` discovery page.

### `POST /api/portfolio/deposit`

Adds virtual cash through the atomic `add_portfolio_contribution` RPC, records
an append-only contribution receipt, and updates today's contribution-aware
history point without increasing invested portfolio value.

JSON body:

```json
{
  "amount": 10000,
  "requestId": "web-deposit-018f3a52"
}
```

`requestId` is optional for compatibility, but clients should generate one and
reuse it when retrying. A repeated id returns the original receipt without
adding cash twice; reusing it for a different amount returns `409`.

The dashboard sends this mutation as JSON and reuses the same request id until
the server confirms the addition.

### `POST /api/trade`

Executes a market buy or sell for the authenticated user.

JSON body:

```json
{
  "clientOrderId": "web-order-018f3a52",
  "symbol": "AAPL",
  "side": "buy",
  "orderMode": "shares",
  "quantity": 1
}
```

Dollar-based orders are also supported for fractional-share buys/sells:

```json
{
  "clientOrderId": "web-order-018f3a53",
  "symbol": "AAPL",
  "side": "buy",
  "orderMode": "dollars",
  "dollarAmount": 100
}
```

Server behavior:

- Authenticates through Supabase session cookies.
- Replays an existing `clientOrderId` receipt before requesting market data.
- Fetches or reuses the current server-cached provider quote.
- Rejects buys with insufficient cash.
- Rejects sells with insufficient shares.
- Recomputes the execution total inside PostgreSQL instead of trusting a submitted total.
- Atomically writes `holdings`, `trades`, cash balance, invested portfolio value, and today's `portfolio_history` snapshot.
- Returns the refreshed account snapshot and execution receipt (`id`, `clientOrderId`, `replayed`, price, quantity, and total) for the UI.

### `POST /api/guest/trade`

Executes a browser-local guest order. The request includes an opaque signed guest-state token and order intent, but no trusted price. The route enforces same-origin mutation guards and rate limits, verifies the state signature, fetches the server quote, updates the bounded guest ledger, and returns the next signed state plus an idempotent receipt.

### `POST /api/guest/import`

Imports one verified guest portfolio into one newly registered, untouched starter account. The authenticated route verifies the signed state and calls a service-role-only database function that atomically imports bounded holdings, trades, and history. A successful import is idempotent; a different replay or any existing account activity is rejected.

## Database Notes

The standard portfolio MVP uses the required tables from `AGENTS.md`. Challenge
orders are separately executed by the server-only
`execute_challenge_market_trade` Postgres RPC installed in
`20260526030000_challenge_progression_platform.sql`; it locks the challenge
account and atomically writes its holding, trade, progress, and rank-cache
state.

`20260712000000_core_financial_security.sql` makes portfolio and challenge
ledger tables client-read-only and installs the idempotent server-only RPCs for
account initialization, onboarding, cash contributions, quote refreshes, and
both standard and challenge market orders.

Recommended index for cleaner holding lookups:

```sql
create unique index if not exists holdings_user_symbol_key
on public.holdings (user_id, symbol);
```
