import { getAllowlistedRoots } from "@/lib/config";
import { prisma } from "@/lib/prisma";

export type AllowlistRootRecord = {
  id: number | null;
  rootDomain: string;
  source: "built-in" | "user";
  createdAt: string | null;
};

function parseHostname(input: string): string {
  const trimmed = input.trim().toLowerCase();

  if (!trimmed) {
    throw new Error("Target is required");
  }

  if (trimmed.includes("://")) {
    return new URL(trimmed).hostname.toLowerCase();
  }

  return new URL(`https://${trimmed}`).hostname.toLowerCase();
}

export function normalizeHostname(input: string): string {
  const hostname = parseHostname(input);

  if (hostname === "localhost") {
    throw new Error("localhost is not allowed");
  }

  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
    throw new Error("IP addresses are not allowed");
  }

  return hostname;
}

export function getRootDomain(hostname: string): string {
  const parts = hostname.toLowerCase().split(".");

  if (parts.length < 2) {
    return hostname;
  }

  return parts.slice(-2).join(".");
}

export function normalizeAllowlistRoot(input: string): string {
  return getRootDomain(normalizeHostname(input));
}

function matchesAllowlistRoot(hostname: string, root: string): boolean {
  return hostname === root || hostname.endsWith(`.${root}`);
}

export function findMatchedAllowlistRoot(hostname: string, roots: string[]): string | null {
  const normalized = hostname.toLowerCase();
  const matches = roots.filter((root) =>
    matchesAllowlistRoot(normalized, root.toLowerCase()),
  );

  if (matches.length === 0) {
    return null;
  }

  // Use the most specific matching root to keep scan scope as narrow as possible.
  return matches.sort((a, b) => b.length - a.length)[0];
}

export function isAllowlistedHost(hostname: string, extraRoots: string[] = []): boolean {
  return findMatchedAllowlistRoot(hostname, [...getAllowlistedRoots(), ...extraRoots]) !== null;
}

export function getMatchedAllowlistRoot(hostname: string, extraRoots: string[] = []): string | null {
  return findMatchedAllowlistRoot(hostname, [...getAllowlistedRoots(), ...extraRoots]);
}

export async function getUserAllowlistedRoots(): Promise<string[]> {
  const roots = await prisma.allowlistedRoot.findMany({
    select: { rootDomain: true },
    orderBy: { rootDomain: "asc" },
  });

  return roots.map((root) => root.rootDomain);
}

export async function listAllowlistedRoots(): Promise<AllowlistRootRecord[]> {
  const builtInRoots = getAllowlistedRoots().map((root): AllowlistRootRecord => ({
    id: null,
    rootDomain: root,
    source: "built-in",
    createdAt: null,
  }));

  const userRoots = await prisma.allowlistedRoot.findMany({
    orderBy: { rootDomain: "asc" },
  });

  return [
    ...builtInRoots,
    ...userRoots.map((root): AllowlistRootRecord => ({
      id: root.id,
      rootDomain: root.rootDomain,
      source: "user",
      createdAt: root.createdAt.toISOString(),
    })),
  ];
}

export async function getMatchedAllowlistRootForHost(hostname: string): Promise<string | null> {
  return getMatchedAllowlistRoot(hostname, await getUserAllowlistedRoots());
}

export async function isHostAllowlisted(hostname: string): Promise<boolean> {
  return (await getMatchedAllowlistRootForHost(hostname)) !== null;
}

export async function createAllowlistedRoot(input: string, userId: number) {
  const rootDomain = normalizeAllowlistRoot(input);

  return prisma.allowlistedRoot.upsert({
    where: { rootDomain },
    update: {},
    create: {
      rootDomain,
      createdById: userId,
    },
  });
}

export async function assertAllowlistedHost(input: string): Promise<{
  hostname: string;
  rootDomain: string;
}> {
  const hostname = normalizeHostname(input);
  const matchedRoot = await getMatchedAllowlistRootForHost(hostname);
  if (!matchedRoot) {
    throw new Error("Target is not in the allowlist");
  }

  return {
    hostname,
    rootDomain: matchedRoot,
  };
}
