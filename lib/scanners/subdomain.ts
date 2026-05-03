import dns from "node:dns/promises";

export type SubdomainResult = {
  hostname: string;
  resolved: boolean;
  records: string[];
};

function normalizeCandidate(value: string): string[] {
  return value
    .split("\n")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
    .flatMap((item) => item.split(","));
}

export async function fetchPassiveSubdomains(rootDomain: string): Promise<string[]> {
  const response = await fetch(
    `https://crt.sh/?q=%25.${encodeURIComponent(rootDomain)}&output=json`,
    {
      headers: { "user-agent": "defensive-dashboard/1.0" },
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error(`Passive lookup failed with status ${response.status}`);
  }

  const payload = (await response.json()) as Array<{ name_value?: string }>;
  const found = new Set<string>();

  for (const row of payload) {
    if (!row.name_value) {
      continue;
    }

    for (const candidate of normalizeCandidate(row.name_value)) {
      if (candidate.includes("*")) {
        continue;
      }

      if (!candidate.endsWith(`.${rootDomain}`) && candidate !== rootDomain) {
        continue;
      }

      found.add(candidate);
    }
  }

  return Array.from(found).slice(0, 50);
}

export async function resolveSubdomains(hostnames: string[]): Promise<SubdomainResult[]> {
  const checks = hostnames.map(async (hostname) => {
    try {
      const [a, aaaa, cname] = await Promise.allSettled([
        dns.resolve4(hostname),
        dns.resolve6(hostname),
        dns.resolveCname(hostname),
      ]);

      const records = [a, aaaa, cname]
        .filter((result): result is PromiseFulfilledResult<string[]> => result.status === "fulfilled")
        .flatMap((result) => result.value);

      return {
        hostname,
        resolved: records.length > 0,
        records,
      };
    } catch {
      return {
        hostname,
        resolved: false,
        records: [],
      };
    }
  });

  return Promise.all(checks);
}

export async function runSubdomainScan(rootDomain: string): Promise<SubdomainResult[]> {
  const passive = await fetchPassiveSubdomains(rootDomain);

  if (passive.length === 0) {
    return [];
  }

  return resolveSubdomains(passive);
}
