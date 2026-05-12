# Stockzeo Trading API

Stockzeo keeps all trading mutations server-side. Client code can request an order, but the server fetches the current Finnhub quote before it writes holdings, trades, portfolio totals, or portfolio history.

## Balance Model

Stockzeo tracks cash and invested portfolio value separately:

- `cash_balance` is buying power and is the only value changed by deposits.
- `total_value` is the invested portfolio balance, calculated from holdings after trades.
- Total account value is displayed as cash plus invested portfolio value.
- `portfolio_history` stores both `cash_balance` and invested `total_value` for the current day.
- New accounts start with `1000` in paper cash and `0` invested portfolio balance.

## Market Data Cache

Finnhub data is read through a server-side cache in `lib/market/cache.ts`.
Quote data uses a short TTL so trading screens stay near realtime, while
profiles, candles, search, and news use longer TTLs to avoid exceeding the
60-calls-per-minute Finnhub limit. Cache misses are deduplicated per key, and
stale data can be reused briefly if Finnhub is slow or unavailable.

## Environment

Required for market data:

```bash
FINNHUB_API_KEY=your_finnhub_key
```

`NEXT_PUBLIC_FINNHUB_API_KEY` is also read as a local fallback, but production should use `FINNHUB_API_KEY` so the token stays server-only.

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

Returns quote, company profile, 180 daily candles, and recent company news.
If Finnhub rejects historical candles for the configured plan, the response
still returns quote/profile/news data and supplies a small quote-based session
chart fallback using previous close, open, low, high, and current price.

### `GET /api/market/trending`

Returns Stockzeo's internally tracked discovery symbols enriched with Finnhub
quote/profile data. The tracked source list lives in `lib/market/trending.ts`.

### `GET /api/market/news`

Returns broad market news from Finnhub for the `/trade` discovery page.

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
- Fetches the current Finnhub quote server-side.
- Rejects buys with insufficient cash.
- Rejects sells with insufficient shares.
- Writes `holdings`, `trades`, cash balance, invested portfolio value, and today's `portfolio_history` snapshot.
- Returns the refreshed account snapshot for the UI.

## Database Notes

The current MVP uses the required tables from `AGENTS.md`. For production-grade concurrency, move trade execution into a Postgres RPC transaction that locks the user's `portfolios` and `holdings` rows before validation and writes.

Recommended index for cleaner holding lookups:

```sql
create unique index if not exists holdings_user_symbol_key
on public.holdings (user_id, symbol);
```
