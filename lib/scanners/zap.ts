export type ZapAlert = {
  alert?: string;
  riskdesc?: string;
  description?: string;
  instances?: Array<{ uri?: string; evidence?: string; param?: string }>;
  confidence?: string;
  cweid?: string;
};

export type NormalizedFinding = {
  category: string;
  severity: string;
  title: string;
  evidence?: string;
  source: string;
};

export type ZapFilterKind = "sqli" | "xss";

type NormalizeZapOptions = {
  filterKind?: ZapFilterKind;
  source?: string;
};

function classifyCategory(alert: string, description: string): string {
  const haystack = `${alert} ${description}`.toLowerCase();

  if (haystack.includes("sql")) {
    return "sqli";
  }

  if (haystack.includes("cross site") || haystack.includes("xss")) {
    return "xss";
  }

  return "web";
}

function normalizeSeverity(riskdesc: string | undefined): string {
  if (!riskdesc) {
    return "info";
  }

  const normalized = riskdesc.toLowerCase();

  if (normalized.includes("high")) return "high";
  if (normalized.includes("medium")) return "medium";
  if (normalized.includes("low")) return "low";
  return "info";
}

export function normalizeZapAlerts(payload: unknown, options: NormalizeZapOptions = {}): NormalizedFinding[] {
  const siteList =
    typeof payload === "object" && payload !== null && "site" in payload
      ? ((payload as { site?: Array<{ alerts?: ZapAlert[] }> }).site ?? [])
      : [];

  const source = options.source ?? "zap_baseline";
  const findings: NormalizedFinding[] = [];

  for (const site of siteList) {
    const alerts = site.alerts ?? [];

    for (const alert of alerts) {
      const title = alert.alert ?? "ZAP baseline alert";
      const description = alert.description ?? "";
      const firstInstance = alert.instances?.[0];
      const evidenceParts = [firstInstance?.uri, firstInstance?.param, firstInstance?.evidence].filter(Boolean);
      const category = classifyCategory(title, description);

      if (options.filterKind && category !== options.filterKind) {
        continue;
      }

      findings.push({
        category,
        severity: normalizeSeverity(alert.riskdesc),
        title,
        evidence: evidenceParts.length > 0 ? evidenceParts.join(" | ") : description.slice(0, 350),
        source,
      });
    }
  }

  return findings;
}
