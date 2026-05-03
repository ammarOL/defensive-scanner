import test from "node:test";
import assert from "node:assert/strict";
import { normalizeZapAlerts } from "@/lib/scanners/zap";

test("maps ZAP alerts to normalized findings with SQLi/XSS categories", () => {
  const payload = {
    site: [
      {
        alerts: [
          {
            alert: "SQL Injection",
            riskdesc: "High (Medium)",
            description: "Possible SQL injection",
            instances: [{ uri: "https://a.test", param: "id", evidence: "error" }],
          },
          {
            alert: "Reflected Cross Site Scripting",
            riskdesc: "Medium (Medium)",
            description: "XSS vector",
            instances: [{ uri: "https://a.test", param: "q", evidence: "<script>" }],
          },
        ],
      },
    ],
  };

  const findings = normalizeZapAlerts(payload);
  assert.equal(findings.length, 2);
  assert.equal(findings[0].category, "sqli");
  assert.equal(findings[1].category, "xss");
});

test("filters ZAP findings by scan kind and sets source", () => {
  const payload = {
    site: [
      {
        alerts: [
          { alert: "SQL Injection", riskdesc: "High (Medium)", description: "Possible SQL injection" },
          { alert: "Reflected Cross Site Scripting", riskdesc: "Medium (Medium)", description: "XSS vector" },
        ],
      },
    ],
  };

  const sqliFindings = normalizeZapAlerts(payload, { filterKind: "sqli", source: "sqli_scan" });
  const xssFindings = normalizeZapAlerts(payload, { filterKind: "xss", source: "xss_scan" });

  assert.equal(sqliFindings.length, 1);
  assert.equal(sqliFindings[0].category, "sqli");
  assert.equal(sqliFindings[0].source, "sqli_scan");

  assert.equal(xssFindings.length, 1);
  assert.equal(xssFindings[0].category, "xss");
  assert.equal(xssFindings[0].source, "xss_scan");
});
