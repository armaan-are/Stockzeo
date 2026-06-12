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

test("friends migration documents social visibility in the repo", async () => {
  const sql = await readFile(
    new URL("../supabase/migrations/20260612000000_friends_social.sql", import.meta.url),
    "utf8"
  );

  assert.match(sql, /create view public\.friend_profiles/);
  assert.match(sql, /security_invoker = true/);
  assert.match(sql, /accepted friends can read trade activity/);
});
