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
    new URL("../src/app/api/internal/challenges/settle/route.ts", import.meta.url),
    "utf8"
  );

  assert.match(source, /CHALLENGE_SETTLEMENT_SECRET/);
  assert.match(source, /!secretsMatch\(secret, presented\)/);
  assert.match(source, /timingSafeEqual/);
  assert.match(source, /challenge-settlement/);
  assert.match(source, /export const GET = POST/);
  assert.match(source, /Unauthorized settlement request/);
});

test("password reset requests expire, reserve atomically, and stay service-only", async () => {
  const [sql, hardeningSql, helper, callback, resetAction] = await Promise.all([
    readFile(
      new URL(
        "../supabase/migrations/20260618000000_password_reset_request_expiry.sql",
        import.meta.url
      ),
      "utf8"
    ),
    readFile(
      new URL(
        "../supabase/migrations/20260712001000_auth_rate_limit_admin_security.sql",
        import.meta.url
      ),
      "utf8"
    ),
    readFile(
      new URL("../src/lib/security/password-reset.ts", import.meta.url),
      "utf8"
    ),
    readFile(new URL("../src/app/auth/callback/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/app/reset-password/actions.ts", import.meta.url), "utf8"),
  ]);

  assert.match(sql, /create table if not exists public\.password_reset_requests/);
  assert.match(sql, /expires_at timestamptz not null/);
  assert.match(sql, /token_hash text unique not null/);
  assert.match(sql, /alter table public\.password_reset_requests enable row level security/);
  assert.match(sql, /revoke all on public\.password_reset_requests from anon, authenticated/);
  assert.match(sql, /grant all on public\.password_reset_requests to service_role/);
  assert.match(helper, /PASSWORD_RESET_TTL_MS = 30 \* 60 \* 1000/);
  assert.match(hardeningSql, /create or replace function public\.reserve_password_reset_request/);
  assert.match(hardeningSql, /create or replace function public\.consume_password_reset_request/);
  assert.match(hardeningSql, /reservation_expires_at > now\(\)/);
  assert.match(hardeningSql, /grant execute on function public\.reserve_password_reset_request[\s\S]*to service_role/);
  assert.match(callback, /verifyPasswordResetRequest/);
  assert.match(callback, /PASSWORD_RESET_COOKIE/);
  assert.match(resetAction, /reservePasswordResetRequest/);
  assert.match(resetAction, /releasePasswordResetReservation/);
  assert.match(resetAction, /consumePasswordResetRequest/);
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
