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
