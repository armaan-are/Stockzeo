import assert from "node:assert/strict";
import test from "node:test";

import {
  formatLinkedAuthProviders,
  getLinkedAuthProviders,
} from "../src/lib/auth/linked-providers.ts";

test("detects linked Google and Apple identities", () => {
  const providers = getLinkedAuthProviders({
    identities: [{ provider: "email" }, { provider: "google" }, { provider: "apple" }],
  });

  assert.equal(providers.google, true);
  assert.equal(providers.apple, true);
  assert.deepEqual(providers.labels, ["Google", "Apple"]);
  assert.equal(formatLinkedAuthProviders(providers), "Google, Apple");
});

test("falls back to app metadata provider list", () => {
  const providers = getLinkedAuthProviders({
    app_metadata: { provider: "google", providers: ["email", "apple"] },
    identities: null,
  });

  assert.equal(providers.google, true);
  assert.equal(providers.apple, true);
});

test("labels accounts without social providers as email only", () => {
  const providers = getLinkedAuthProviders({
    identities: [{ provider: "email" }],
  });

  assert.equal(providers.google, false);
  assert.equal(providers.apple, false);
  assert.equal(formatLinkedAuthProviders(providers), "Email only");
});
