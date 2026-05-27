import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("challenge arena migration makes ledger writes service-role only", async () => {
  const sql = await readFile(
    new URL("../supabase/migrations/20260526020000_challenges_campus_arenas.sql", import.meta.url),
    "utf8"
  );

  assert.match(sql, /drop policy if exists "users create own challenge accounts"/);
  assert.match(sql, /drop policy if exists "users manage own achievements"/);
  assert.match(sql, /create policy "users read own achievements"/);
  assert.match(sql, /create policy "service role manages challenge accounts"/);
  assert.match(sql, /create policy "service role manages challenge holdings"/);
  assert.match(sql, /create policy "service role manages challenge trades"/);
  assert.match(sql, /using \(is_active = true and scope = 'global'\)/);
  assert.match(sql, /create policy "service role manages campus membership"/);
});

test("settlement route requires the configured bearer secret", async () => {
  const source = await readFile(
    new URL("../app/api/internal/challenges/settle/route.ts", import.meta.url),
    "utf8"
  );

  assert.match(source, /CHALLENGE_SETTLEMENT_SECRET/);
  assert.match(source, /presented !== secret/);
  assert.match(source, /Unauthorized settlement request/);
});

test("challenge progression migration makes orders atomic and caches private ranks", async () => {
  const sql = await readFile(
    new URL(
      "../supabase/migrations/20260526030000_challenge_progression_platform.sql",
      import.meta.url
    ),
    "utf8"
  );

  assert.match(sql, /create table if not exists public\.challenge_progress/);
  assert.match(sql, /create table if not exists public\.challenge_progress_events/);
  assert.match(sql, /create table if not exists public\.challenge_leaderboard_cache/);
  assert.match(sql, /create table if not exists public\.challenge_categories/);
  assert.match(sql, /create table if not exists public\.challenge_category_assignments/);
  assert.match(sql, /create or replace function public\.execute_challenge_market_trade/);
  assert.match(sql, /for update/);
  assert.match(sql, /revoke all on function public\.refresh_challenge_leaderboard_cache/);
  assert.match(sql, /revoke all on function public\.execute_challenge_market_trade/);
  assert.match(sql, /grant execute on function public\.execute_challenge_market_trade[\s\S]*to service_role/);
  assert.match(sql, /create policy "users read own cached ranks"/);
});
