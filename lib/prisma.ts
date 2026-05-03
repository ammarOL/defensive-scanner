import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

declare global {
  var prisma: PrismaClient | undefined;
}

function getSqliteAdapterUrl(): string {
  const value = process.env.DATABASE_URL ?? "file:./dev.db";
  if (value.startsWith("file:")) {
    return value.slice(5);
  }

  return value;
}

const adapter = new PrismaBetterSqlite3({
  url: getSqliteAdapterUrl(),
});

export const prisma = globalThis.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalThis.prisma = prisma;
}
