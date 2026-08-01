import assert from "node:assert/strict";
import test from "node:test";
import {
  getCampusDisplayName,
  getCampusIdentityFromEmail,
} from "../src/lib/campus/domain.ts";

test("normalizes department subdomains to the parent edu campus", () => {
  assert.deepEqual(getCampusIdentityFromEmail("student@engineering.uconn.edu"), {
    domain: "uconn.edu",
    fallbackName: "UCONN",
  });
});

test("rejects personal addresses and uses an uppercase unmapped fallback", () => {
  assert.equal(getCampusIdentityFromEmail("student@gmail.com"), null);
  const campus = getCampusIdentityFromEmail("student@samplecollege.edu");

  assert.ok(campus);
  assert.equal(getCampusDisplayName(campus), "SAMPLECOLLEGE");
  assert.equal(getCampusDisplayName(campus, "Sample College"), "Sample College");
});
