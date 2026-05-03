import test from "node:test";
import assert from "node:assert/strict";
import { assertAllowlistedHost, isAllowlistedHost, normalizeAllowlistRoot } from "@/lib/targets";

test("built-in allowlisted host passes validation", async () => {
  const result = await assertAllowlistedHost("juice-shop.herokuapp.com");
  assert.equal(result.hostname, "juice-shop.herokuapp.com");
  assert.equal(result.rootDomain, "juice-shop.herokuapp.com");
});

test("user allowlisted root matches root and subdomains", () => {
  assert.equal(isAllowlistedHost("example.com", ["example.com"]), true);
  assert.equal(isAllowlistedHost("scan.example.com", ["example.com"]), true);
});

test("non-allowlisted host is rejected", async () => {
  assert.equal(isAllowlistedHost("example.com"), false);
  await assert.rejects(() => assertAllowlistedHost("example.com"));
});

test("allowlist root input is normalized to the root domain", () => {
  assert.equal(normalizeAllowlistRoot("https://www.example.com/path"), "example.com");
});

test("localhost and IP addresses are rejected", () => {
  assert.throws(() => normalizeAllowlistRoot("localhost"));
  assert.throws(() => normalizeAllowlistRoot("127.0.0.1"));
});
