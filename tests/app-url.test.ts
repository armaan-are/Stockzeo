import assert from "node:assert/strict";
import { test } from "node:test";

import {
  createAppUrl,
  getConfiguredAppOrigin,
  getRequestAppOrigin,
  PUBLIC_RELEASE_ORIGIN,
} from "../src/lib/app-url.ts";

test("defaults absolute app URLs to the canonical production origin", () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  delete process.env.NEXT_PUBLIC_SITE_URL;

  try {
    assert.equal(getConfiguredAppOrigin(), PUBLIC_RELEASE_ORIGIN);
    assert.equal(
      createAppUrl("/auth/callback?next=/reset-password"),
      `${PUBLIC_RELEASE_ORIGIN}/auth/callback?next=/reset-password`
    );
  } finally {
    if (originalSiteUrl) {
      process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    }
  }
});

test("uses the current request origin for local and production hosts", () => {
  assert.equal(
    getRequestAppOrigin(new Headers({ origin: "http://localhost:3000" })),
    "http://localhost:3000"
  );
  assert.equal(
    getRequestAppOrigin(
      new Headers({ origin: "https://www.stockzeo.com" })
    ),
    PUBLIC_RELEASE_ORIGIN
  );
});

test("prefers the production request host over a stale localhost origin", () => {
  assert.equal(
    getRequestAppOrigin(
      new Headers({
        host: "www.stockzeo.com",
        origin: "http://localhost:3000",
        "x-forwarded-proto": "https",
      })
    ),
    PUBLIC_RELEASE_ORIGIN
  );
});

test("falls back to forwarded host when an origin header is absent", () => {
  assert.equal(
    getRequestAppOrigin(
      new Headers({
        "x-forwarded-host": "www.stockzeo.com",
        "x-forwarded-proto": "https",
      })
    ),
    PUBLIC_RELEASE_ORIGIN
  );
});

test("ignores a localhost site URL fallback in production", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const mutableEnv = process.env as Record<string, string | undefined>;
  mutableEnv.NODE_ENV = "production";
  process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";

  try {
    assert.equal(getConfiguredAppOrigin(), PUBLIC_RELEASE_ORIGIN);
  } finally {
    mutableEnv.NODE_ENV = originalNodeEnv;
    if (originalSiteUrl) {
      process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    } else {
      delete process.env.NEXT_PUBLIC_SITE_URL;
    }
  }
});
