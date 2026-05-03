const defaultAllowlist = ["juice-shop.herokuapp.com"];

export const SAFE_PORTS = [80, 443, 8080, 8443, 3000, 40123] as const;

export function getAllowlistedRoots(): string[] {
  const roots =
    process.env.ALLOWLIST_ROOTS?.split(",")
      .map((root) => root.trim().toLowerCase())
      .filter(Boolean) ?? [];

  if (roots.length === 0) {
    return defaultAllowlist;
  }

  return Array.from(new Set([...defaultAllowlist, ...roots]));
}

export function getSessionTtlHours(): number {
  const raw = Number(process.env.SESSION_TTL_HOURS ?? "12");
  if (Number.isNaN(raw) || raw <= 0) {
    return 12;
  }

  return raw;
}

export function getWorkerConcurrency(): number {
  const raw = Number(process.env.WORKER_CONCURRENCY ?? "2");
  if (Number.isNaN(raw) || raw < 1) {
    return 2;
  }

  return raw;
}
