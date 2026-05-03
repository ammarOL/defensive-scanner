import test from "node:test";
import assert from "node:assert/strict";
import { probePort, runPortScan } from "@/lib/scanners/port";

test("probePort returns closed for non-listening socket", async () => {
  const result = await probePort("127.0.0.1", 40124, 400);
  assert.equal(result.state, "closed");
});

test("runPortScan returns structured safe-port results", async () => {
  const results = await runPortScan("127.0.0.1");
  assert.ok(results.length > 0);
  assert.ok(results.every((entry) => typeof entry.port === "number" && ["open", "closed"].includes(entry.state)));
});
