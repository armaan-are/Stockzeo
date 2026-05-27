# Stockzeo Trading API

Stockzeo keeps all trading mutations server-side. Client code can request an order, but the server obtains the current provider quote before it writes holdings, trades, portfolio totals, or portfolio history.

## Balance Model

Stockzeo tracks cash and invested portfolio value separately:

- `cash_balance` is buying power and is the only value changed by deposits.
- `total_value` is the invested portfolio balance, calculated from holdings after trades.
- Total account value is displayed as cash plus invested portfolio value.
- `portfolio_history` stores both `cash_balance` and invested `total_value` for the current day.
- New accounts start with `1000` in paper cash and `0` invested portfolio balance.

## Market Data Cache

Provider data is read through `lib/market/cache.ts`. In production it persists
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

`NEXT_PUBLIC_FINNHUB_API_KEY` is also read as a local fallback, but production should use `FINNHUB_API_KEY` so the token stays server-only. Never expose `SUPABASE_SERVICE_ROLE_KEY` with a `NEXT_PUBLIC_` name or in browser code.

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
list lives in `lib/market/trending.ts`.

### `GET /api/market/news`

Returns broad market news for the `/trade` discovery page.

### `POST /api/portfolio/deposit`

Adds paper cash to the authenticated user's cash balance and updates today's
`portfolio_history` row without increasing invested portfolio value.

JSON body:

```json
{
  "amount": 10000
}
```

The route also accepts form posts, which lets the dashboard Deposit button work without client-side JavaScript.

### `POST /api/trade`

Executes a market buy or sell for the authenticated user.

JSON body:

```json
{
  "symbol": "AAPL",
  "side": "buy",
  "orderMode": "shares",
  "quantity": 1
}
```

Dollar-based orders are also supported for fractional-share buys/sells:

```json
{
  "symbol": "AAPL",
  "side": "buy",
  "orderMode": "dollars",
  "dollarAmount": 100
}
```

Server behavior:

- Authenticates through Supabase session cookies.
- Fetches or reuses the current server-cached provider quote.
- Rejects buys with insufficient cash.
- Rejects sells with insufficient shares.
- Writes `holdings`, `trades`, cash balance, invested portfolio value, and today's `portfolio_history` snapshot.
- Returns the refreshed account snapshot for the UI.

## Database Notes

The standard portfolio MVP uses the required tables from `AGENTS.md`. Challenge
orders are separately executed by the server-only
`execute_challenge_market_trade` Postgres RPC installed in
`20260526030000_challenge_progression_platform.sql`; it locks the challenge
account and atomically writes its holding, trade, progress, and rank-cache
state.

The standard portfolio order path should receive the same RPC treatment before
paper balances are used in a high-concurrency deployment.

Recommended index for cleaner holding lookups:

```sql
create unique index if not exists holdings_user_symbol_key
on public.holdings (user_id, symbol);
```
