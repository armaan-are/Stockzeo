import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  assertSameOrigin,
  sanitizeReturnPath,
} from "../src/lib/security/request.ts";
import {
  MAX_CUSTOM_MARKET_DAYS,
  normalizeMarketSymbol,
  parseMarketRange,
} from "../src/lib/market/request.ts";
import {
  hasRecentAuthentication,
  RECENT_AUTH_WINDOW_MS,
} from "../src/lib/security/recent-auth.ts";
import { getSupabaseCookieOptions } from "../src/lib/supabase/cookie-options.ts";

test("return paths remain on the current origin", () => {
  assert.equal(sanitizeReturnPath("/trade/AAPL?range=1y#chart"), "/trade/AAPL?range=1y#chart");
  assert.equal(sanitizeReturnPath("//evil.example"), "/dashboard");
  assert.equal(sanitizeReturnPath("/\\evil.example"), "/dashboard");
  assert.equal(sanitizeReturnPath("/%5cevil.example"), "/dashboard");
  assert.equal(sanitizeReturnPath("/%2f%2fevil.example"), "/dashboard");
  assert.equal(sanitizeReturnPath("https://evil.example"), "/dashboard");
  assert.equal(sanitizeReturnPath("/trade\u0000"), "/dashboard");
});

test("cookie-backed mutations require same-origin browser metadata", () => {
  assert.doesNotThrow(() =>
    assertSameOrigin(
      new Request("https://www.stockzeo.com/api/friends/request", {
        headers: {
          origin: "https://www.stockzeo.com",
          "sec-fetch-site": "same-origin",
        },
        method: "POST",
      })
    )
  );

  assert.throws(() =>
    assertSameOrigin(
      new Request("https://www.stockzeo.com/api/friends/request", {
        headers: { origin: "https://evil.example" },
        method: "POST",
      })
    )
  );
  assert.throws(() =>
    assertSameOrigin(
      new Request("https://www.stockzeo.com/api/friends/request", {
        headers: { "sec-fetch-site": "same-site" },
        method: "POST",
      })
    )
  );
  assert.throws(() =>
    assertSameOrigin(
      new Request("https://www.stockzeo.com/api/friends/request", {
        method: "POST",
      })
    )
  );
});

test("market request inputs are bounded and strictly parsed", () => {
  const now = Date.UTC(2026, 6, 12, 12);

  assert.equal(normalizeMarketSymbol(" brk.b "), "BRK.B");
  assert.equal(normalizeMarketSymbol("AAPL<script>"), null);
  assert.equal(normalizeMarketSymbol("A".repeat(16)), null);
  assert.deepEqual(parseMarketRange(new URLSearchParams("range=1y"), now), {
    days: 365,
    useIpoDate: false,
  });
  assert.deepEqual(
    parseMarketRange(
      new URLSearchParams("range=custom&from=2026-07-01&to=2026-07-10"),
      now
    ),
    { days: 10, to: Date.UTC(2026, 6, 10, 23, 59, 59) / 1000 }
  );
  assert.equal(
    parseMarketRange(
      new URLSearchParams("range=custom&from=2026-02-30&to=2026-03-02"),
      now
    ),
    null
  );
  assert.equal(parseMarketRange(new URLSearchParams("range=forever"), now), null);
  assert.equal(
    parseMarketRange(
      new URLSearchParams(
        `range=custom&from=2000-01-01&to=${new Date(now).toISOString().slice(0, 10)}`
      ),
      now
    ),
    null
  );
  assert.equal(MAX_CUSTOM_MARKET_DAYS, 3650);
});

test("recent-auth checks expire after fifteen minutes", () => {
  const now = Date.UTC(2026, 6, 12, 12);

  assert.equal(hasRecentAuthentication(new Date(now - 60_000).toISOString(), now), true);
  assert.equal(
    hasRecentAuthentication(new Date(now - RECENT_AUTH_WINDOW_MS - 1).toISOString(), now),
    false
  );
  assert.equal(hasRecentAuthentication(null, now), false);
  assert.equal(hasRecentAuthentication("not-a-date", now), false);
});

test("Supabase SSR cookies are server-only and production-secure", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const mutableEnv = process.env as Record<string, string | undefined>;

  try {
    mutableEnv.NODE_ENV = "production";
    assert.deepEqual(getSupabaseCookieOptions(), {
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secure: true,
    });
  } finally {
    mutableEnv.NODE_ENV = originalNodeEnv;
  }
});

test("friend payload code never selects or serializes profile email", async () => {
  const files = await Promise.all(
    [
      "src/app/api/mobile/friends/route.ts",
      "src/app/api/friends/search/route.ts",
      "src/app/friends/page.tsx",
      "src/lib/friends/public-profile.ts",
    ].map((path) => readFile(new URL(`../${path}`, import.meta.url), "utf8"))
  );

  for (const source of files) {
    assert.doesNotMatch(source, /select\([^)]*email/);
    assert.doesNotMatch(source, /\bemail\s*:/);
  }

  assert.match(files[0], /acceptedFriendIds/);
});

test("JSON guards enforce media type, bytes, and UTF-8 before parsing", async () => {
  const [source, responses] = await Promise.all([
    readFile(new URL("../src/lib/api/guards.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/lib/api/responses.ts", import.meta.url), "utf8"),
  ]);

  assert.match(source, /application\/json/);
  assert.match(source, /body\.byteLength > maxBytes/);
  assert.match(source, /TextDecoder\("utf-8", \{ fatal: true \}\)/);
  assert.match(responses, /\{ code, error: message \}/);
});

test("Finnhub credentials never fall back to a public environment variable", async () => {
  const source = await readFile(
    new URL("../src/lib/market/finnhub.ts", import.meta.url),
    "utf8"
  );

  assert.doesNotMatch(source, /process\.env\.NEXT_PUBLIC_FINNHUB_API_KEY/);
  assert.match(source, /process\.env\.FINNHUB_API_KEY/);
});
