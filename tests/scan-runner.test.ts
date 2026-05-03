import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import type { PrismaClient } from "@prisma/client";

const tempDir = mkdtempSync(path.join(tmpdir(), "scan-runner-"));
const dbPath = path.join(tempDir, "test.db");
process.env.DATABASE_URL = `file:${dbPath}`;

const db = new Database(dbPath);
db.exec("PRAGMA foreign_keys = ON;");
db.exec(readFileSync("prisma/init.sql", "utf8"));
db.close();

let prisma: PrismaClient;
let claimQueuedJobs: typeof import("@/lib/scan-runner").claimQueuedJobs;
let processJob: typeof import("@/lib/scan-runner").processJob;

test.before(async () => {
  ({ prisma } = await import("@/lib/prisma"));
  ({ claimQueuedJobs, processJob } = await import("@/lib/scan-runner"));
});

test.after(async () => {
  await prisma.$disconnect();
  rmSync(tempDir, { recursive: true, force: true });
});

async function createQueuedZapJob() {
  const user = await prisma.user.create({
    data: {
      username: `runner-${Date.now()}-${Math.random()}`,
      passwordHash: "test",
    },
  });
  const target = await prisma.target.create({
    data: {
      hostname: `target-${Date.now()}.example.com`,
      rootDomain: "example.com",
      createdBy: user.id,
    },
  });

  return prisma.scanJob.create({
    data: {
      type: "zap_baseline",
      status: "queued",
      targetId: target.id,
      requestedById: user.id,
    },
  });
}

test("claimQueuedJobs marks queued jobs as running", async () => {
  const job = await createQueuedZapJob();
  const claimedIds = await claimQueuedJobs(1);
  const updated = await prisma.scanJob.findUniqueOrThrow({ where: { id: job.id } });

  assert.deepEqual(claimedIds, [job.id]);
  assert.equal(updated.status, "running");
  assert.ok(updated.startedAt);
});

test("processJob records failed status and error message", async () => {
  const job = await createQueuedZapJob();
  await prisma.scanJob.update({
    where: { id: job.id },
    data: {
      status: "running",
      startedAt: new Date(),
    },
  });

  await processJob(job.id);
  const updated = await prisma.scanJob.findUniqueOrThrow({ where: { id: job.id } });

  assert.equal(updated.status, "failed");
  assert.equal(updated.errorMessage, "zap_baseline job requires options.reportJson");
  assert.ok(updated.completedAt);
});
