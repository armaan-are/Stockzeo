import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("financial ledgers are client-read-only and use service RPCs", async () => {
  const [sql, tradeRoute, depositRoute, refreshHelper] = await Promise.all([
    readFile(
      new URL(
        "../supabase/migrations/20260712000000_core_financial_security.sql",
        import.meta.url
      ),
      "utf8"
    ),
    readFile(new URL("../src/app/api/trade/route.ts", import.meta.url), "utf8"),
    readFile(
      new URL("../src/app/api/portfolio/deposit/route.ts", import.meta.url),
      "utf8"
    ),
    readFile(
      new URL("../src/lib/trading/portfolio-refresh.ts", import.meta.url),
      "utf8"
    ),
  ]);

  assert.match(sql, /revoke insert, update, delete, truncate, references, trigger[\s\S]*public\.portfolios[\s\S]*public\.user_achievements/);
  assert.match(sql, /drop policy if exists "users insert own portfolios"/);
  assert.match(sql, /create table if not exists public\.portfolio_contributions/);
  assert.match(sql, /create or replace function public\.add_portfolio_contribution/);
  assert.match(sql, /create or replace function public\.refresh_portfolio_market_snapshot/);
  assert.match(sql, /v_total_amount := round\(p_quantity \* p_price, 2\)/);
  assert.doesNotMatch(tradeRoute, /p_total_amount/);
  assert.match(tradeRoute, /clientOrderId/);
  assert.match(tradeRoute, /request_fingerprint/);
  assert.match(depositRoute, /add_portfolio_contribution/);
  assert.doesNotMatch(depositRoute, /\.from\("portfolios"\)[\s\S]*\.update/);
  assert.match(refreshHelper, /refresh_portfolio_market_snapshot/);
  assert.doesNotMatch(refreshHelper, /\.from\("holdings"\)[\s\S]*\.update/);
});

test("standard and challenge order retries return stored receipts before provider work", async () => {
  const [tradeRoute, challengeHelper, challengeRoute, sql] = await Promise.all([
    readFile(new URL("../src/app/api/trade/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/lib/challenges/account.ts", import.meta.url), "utf8"),
    readFile(
      new URL("../src/app/api/challenges/[slug]/trade/route.ts", import.meta.url),
      "utf8"
    ),
    readFile(
      new URL(
        "../supabase/migrations/20260712000000_core_financial_security.sql",
        import.meta.url
      ),
      "utf8"
    ),
  ]);

  assert.ok(
    tradeRoute.indexOf('.from("trades")') < tradeRoute.indexOf("getStockQuote(symbol)"),
    "standard order receipt lookup should precede quote retrieval"
  );
  assert.ok(
    challengeHelper.indexOf('.from("challenge_trades")') <
      challengeHelper.indexOf("getStockQuote(symbol)"),
    "challenge order receipt lookup should precede quote retrieval"
  );
  assert.match(challengeRoute, /clientOrderId/);
  assert.match(sql, /challenge_trades_account_client_order_key/);
  assert.match(sql, /request_fingerprint <> p_request_fingerprint/);
  assert.match(sql, /'replayed', true/);
});

test("admin access is id-only and distributed rate limits expire", async () => {
  const [sql, adminAccess, rateLimit] = await Promise.all([
    readFile(
      new URL(
        "../supabase/migrations/20260712001000_auth_rate_limit_admin_security.sql",
        import.meta.url
      ),
      "utf8"
    ),
    readFile(new URL("../src/lib/admin/access.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/lib/security/rate-limit.ts", import.meta.url), "utf8"),
  ]);

  assert.match(sql, /ar\.user_id = \(select auth\.uid\(\)\)/);
  assert.doesNotMatch(sql, /auth\.email\(\)/);
  assert.match(sql, /alter column user_id set not null/);
  assert.match(adminAccess, /\.eq\("user_id", user\.id\)/);
  assert.doesNotMatch(adminAccess, /email\.eq/);
  assert.match(sql, /reset_at < v_now - interval '24 hours'/);
  assert.match(rateLimit, /RateLimitUnavailableError/);
  assert.match(rateLimit, /createHash\("sha256"\)/);
  assert.match(
    rateLimit,
    /typeof \(source as HeaderReader\)\.get === "function"/,
    "rate-limit IP extraction must treat Next.js ReadonlyHeaders as a header reader"
  );
});
