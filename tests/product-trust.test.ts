import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("public product copy labels illustrative activity and enforces 13+ signup", async () => {
  const landing = await readFile("src/components/public-auth-landing.tsx", "utf8");
  const support = await readFile("src/lib/support/content.ts", "utf8");
  const supportPage = await readFile("src/app/support/[[...slug]]/page.tsx", "utf8");

  assert.match(landing, /Illustrative examples — not live user activity/);
  assert.match(landing, /min=\{13\}/);
  assert.doesNotMatch(landing, /name: "Armaan"|name: "Sarah"|name: "Mike"/);
  assert.doesNotMatch(support, /\$100,000/);
  assert.match(support, /default virtual cash balance of \$1,000/);
  assert.match(supportPage, /website@armaanare\.com/);
});

test("the web app uses virtual-money language", async () => {
  const addCash = await readFile("src/components/add-cash-button.tsx", "utf8");
  const withdraw = await readFile("src/components/withdraw-button.tsx", "utf8");

  assert.match(addCash, /Add Virtual Cash/);
  assert.match(addCash, /It is not a deposit/);
  assert.match(withdraw, /Sell entire position/);
});

test("guest homepage explains the simulator and the site discloses browser storage", async () => {
  const cookieNotice = await readFile("src/components/cookie-disclaimer.tsx", "utf8");
  const guestDashboard = await readFile("src/components/guest-dashboard.tsx", "utf8");
  const layout = await readFile("src/app/layout.tsx", "utf8");
  const sidebar = await readFile("src/components/app-sidebar.tsx", "utf8");

  assert.doesNotMatch(sidebar, /label: "Achievements"/);
  assert.doesNotMatch(sidebar, /homeDeviceMockup/);
  assert.match(guestDashboard, /homeDeviceMockup/);
  assert.match(guestDashboard, /FeatureIconGraphic/);
  assert.match(guestDashboard, /How StockZeo works/);
  assert.match(guestDashboard, /Start with \$1,000 in virtual cash/);
  assert.match(guestDashboard, /rounded-2xl bg-\[#191D2D\] p-4/);
  assert.doesNotMatch(guestDashboard, /border-l border-white\/12 pl-3/);
  assert.match(guestDashboard, /lineColor="#22c55e"/);
  assert.match(guestDashboard, /#22c55e/);
  assert.match(cookieNotice, /essential cookies and browser storage/);
  assert.match(cookieNotice, /window\.localStorage/);
  assert.match(layout, /<CookieDisclaimer \/>/);
});

test("trade confirmations render server execution data and PWA colors agree", async () => {
  const tradeDesk = await readFile("src/app/trade/trade-desk.tsx", "utf8");
  const appManifest = JSON.parse(await readFile("src/app/manifest.webmanifest", "utf8"));
  const publicManifest = JSON.parse(await readFile("public/manifest.webmanifest", "utf8"));

  assert.match(tradeDesk, /executionReceipt\.quantity/);
  assert.match(tradeDesk, /executionReceipt\.price/);
  assert.match(tradeDesk, /clientOrderId/);
  assert.equal(appManifest.theme_color, "#0B1426");
  assert.equal(publicManifest.theme_color, appManifest.theme_color);
  assert.equal(publicManifest.background_color, appManifest.background_color);
});
