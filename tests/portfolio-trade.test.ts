import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("portfolio trade migration makes orders atomic and rate limits durable", async () => {
  const sql = await readFile(
    new URL(
      "../supabase/migrations/20260612000001_portfolio_trade_and_rate_limits.sql",
      import.meta.url
    ),
    "utf8"
  );

  assert.match(sql, /create table if not exists public\.api_rate_limits/);
  assert.match(sql, /create or replace function public\.check_api_rate_limit/);
  assert.match(sql, /create or replace function public\.execute_portfolio_market_trade/);
  assert.match(sql, /for update/);
  assert.match(sql, /revoke all on function public\.execute_portfolio_market_trade/);
  assert.match(sql, /grant execute on function public\.execute_portfolio_market_trade[\s\S]*to service_role/);
});

test("friends profile lookups stay server mediated", async () => {
  const [friendsSql, cleanupSql, searchRoute, mobileFriendsRoute] =
    await Promise.all([
      readFile(
        new URL(
          "../supabase/migrations/20260612000000_friends_social.sql",
          import.meta.url
        ),
        "utf8"
      ),
      readFile(
        new URL(
          "../supabase/migrations/20260613001000_remove_friend_profiles_view.sql",
          import.meta.url
        ),
        "utf8"
      ),
      readFile(new URL("../src/app/api/friends/search/route.ts", import.meta.url), "utf8"),
      readFile(
        new URL("../src/app/api/mobile/friends/route.ts", import.meta.url),
        "utf8"
      ),
    ]);

  assert.match(friendsSql, /accepted friends can read trade activity/);
  assert.match(cleanupSql, /drop view if exists public\.friend_profiles/);
  assert.match(searchRoute, /createServiceClient/);
  assert.match(searchRoute, /\.from\("users"\)/);
  assert.match(mobileFriendsRoute, /createServiceClient/);
  assert.match(mobileFriendsRoute, /\.from\("users"\)/);
});
