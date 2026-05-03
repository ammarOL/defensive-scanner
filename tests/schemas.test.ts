import test from "node:test";
import assert from "node:assert/strict";
import { createAllowlistRootSchema, createScanSchema } from "@/lib/schemas";

test("createScanSchema rejects malformed payload", () => {
  const parsed = createScanSchema.safeParse({ targetId: "x", type: "boom" });
  assert.equal(parsed.success, false);
});

test("createScanSchema accepts sqli and xss scan types", () => {
  const sqli = createScanSchema.safeParse({ targetId: 1, type: "sqli", options: { reportJson: {} } });
  const xss = createScanSchema.safeParse({ targetId: 1, type: "xss", options: { reportJson: {} } });

  assert.equal(sqli.success, true);
  assert.equal(xss.success, true);
});

test("createAllowlistRootSchema validates root domain payloads", () => {
  assert.equal(createAllowlistRootSchema.safeParse({ rootDomain: "example.com" }).success, true);
  assert.equal(createAllowlistRootSchema.safeParse({ rootDomain: "" }).success, false);
  assert.equal(createAllowlistRootSchema.safeParse({ hostname: "example.com" }).success, false);
});
