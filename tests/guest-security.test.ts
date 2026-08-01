import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("guest trades use server quotes, signed state, same-origin guards, and rate limits", async () => {
  const [route, signing] = await Promise.all([
    readFile(new URL("../src/app/api/guest/trade/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/lib/guest/signing.ts", import.meta.url), "utf8"),
  ]);

  assert.match(route, /guardMutation/);
  assert.match(route, /getStockQuote\(symbol\)/);
  assert.match(route, /getGuestOrderReplay/);
  assert.ok(route.indexOf("getGuestOrderReplay(state, order)") < route.indexOf("getStockQuote(symbol)"));
  assert.match(route, /signGuestPortfolio/);
  assert.doesNotMatch(route, /body\.(price|currentPrice)/);
  assert.match(signing, /createHmac\("sha256"/);
  assert.match(signing, /timingSafeEqual/);
  assert.match(signing, /GUEST_STATE_SIGNING_SECRET/);
  assert.doesNotMatch(signing, /fallback|development-secret|stockzeo-secret/i);
});

test("guest imports are one-time, service-only, and require an untouched starter account", async () => {
  const [route, migration] = await Promise.all([
    readFile(new URL("../src/app/api/guest/import/route.ts", import.meta.url), "utf8"),
    readFile(
      new URL(
        "../supabase/migrations/20260731000000_guest_portfolio_import.sql",
        import.meta.url
      ),
      "utf8"
    ),
  ]);

  assert.match(route, /requireRegisteredUser/);
  assert.match(route, /verifyGuestPortfolioToken/);
  assert.match(route, /createServiceClient/);
  assert.match(route, /p_history: state\.history\.map/);
  assert.match(migration, /guest_id uuid unique not null/);
  assert.match(migration, /Guest portfolio history failed validation/);
  assert.match(migration, /untouched starter account/);
  assert.match(migration, /revoke all on function public\.import_guest_portfolio[\s\S]*anon, authenticated/);
  assert.match(migration, /grant execute on function public\.import_guest_portfolio[\s\S]*to service_role/);
});

test("guest homepage reuses the signed-in dashboard structure and explains simulated trading", async () => {
  const [dashboard, homepage, portfolio, marketData] = await Promise.all([
    readFile(new URL("../src/components/guest-dashboard.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/lib/guest/portfolio.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/lib/guest/generated/nvda-market-data.ts", import.meta.url), "utf8"),
  ]);

  for (const label of [
    "My Performance",
    "Securities Balance",
    "Quick Actions",
    "Holdings preview",
    "Recent activity",
    "Biggest holding",
  ]) {
    assert.match(dashboard, new RegExp(label));
  }

  assert.match(dashboard, /<PerformanceChart/);
  assert.match(dashboard, /How it works: start with this simulated NVIDIA holding and virtual cash/);
  assert.match(dashboard, /place a simulated buy or sell order/);
  assert.match(dashboard, /Create an account whenever you want to save your progress/);
  assert.match(dashboard, /Dismiss how StockZeo works notice/);
  assert.doesNotMatch(dashboard, /static historical Yahoo Finance data/);
  assert.doesNotMatch(dashboard, /Practice immediately/);
  assert.match(homepage, /const demoMovers/);
  assert.doesNotMatch(homepage, /getDailyMarketSnapshot/);
  assert.match(portfolio, /NVDA_DEMO_SNAPSHOT/);
  assert.doesNotMatch(portfolio, /Math\.sin/);
  assert.match(marketData, /Yahoo Finance chart API/);
  assert.doesNotMatch(marketData, /fetch\(/);
});
