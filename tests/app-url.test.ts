import assert from "node:assert/strict";
import { test } from "node:test";

import {
  createAppUrl,
  getConfiguredAppOrigin,
  getRequestAppOrigin,
  PUBLIC_RELEASE_ORIGIN,
} from "../lib/app-url.ts";

test("defaults absolute app URLs to the current public Worker origin", () => {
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
      new Headers({ origin: "https://stockzeo.armaanare4.workers.dev" })
    ),
    PUBLIC_RELEASE_ORIGIN
  );
});

test("falls back to forwarded host when an origin header is absent", () => {
  assert.equal(
    getRequestAppOrigin(
      new Headers({
        "x-forwarded-host": "stockzeo.armaanare4.workers.dev",
        "x-forwarded-proto": "https",
      })
    ),
    PUBLIC_RELEASE_ORIGIN
  );
});
