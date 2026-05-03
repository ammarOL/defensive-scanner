import PQueue from "p-queue";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { getWorkerConcurrency } from "@/lib/config";
import { runPortScan } from "@/lib/scanners/port";
import { runSubdomainScan } from "@/lib/scanners/subdomain";
import { normalizeZapAlerts, type ZapFilterKind } from "@/lib/scanners/zap";

type JobWithTarget = Awaited<ReturnType<typeof loadJob>>;

type FindingInput = {
  category: string;
  severity: string;
  title: string;
  evidence?: string;
  source: string;
};

const queue = new PQueue({ concurrency: getWorkerConcurrency() });
let appRunnerActive = false;

async function loadJob(jobId: number) {
  return prisma.scanJob.findUnique({
    where: { id: jobId },
    include: {
      target: true,
    },
  });
}

async function persistFindings(jobId: number, findings: FindingInput[]) {
  if (findings.length === 0) {
    return;
  }

  await prisma.finding.createMany({
    data: findings.map((finding) => ({
      jobId,
      category: finding.category,
      severity: finding.severity,
      title: finding.title,
      evidence: finding.evidence,
      source: finding.source,
    })),
  });
}

async function processPortJob(job: NonNullable<JobWithTarget>) {
  const result = await runPortScan(job.target.hostname);

  const findings = result
    .filter((item) => item.state === "open")
    .map((item) => ({
      category: "network",
      severity: item.port === 443 ? "info" : "low",
      title: `Open port detected: ${item.port}`,
      evidence: `${job.target.hostname}:${item.port} latency=${item.latencyMs}ms`,
      source: "port_scan",
    }));

  await persistFindings(job.id, findings);

  return result;
}

async function processSubdomainJob(job: NonNullable<JobWithTarget>) {
  const result = await runSubdomainScan(job.target.rootDomain);

  const findings = result.map((item) => ({
    category: "asset_discovery",
    severity: item.resolved ? "info" : "low",
    title: item.resolved
      ? `Resolved subdomain: ${item.hostname}`
      : `Unresolved subdomain candidate: ${item.hostname}`,
    evidence: item.records.join(", "),
    source: "subdomain_scan",
  }));

  await persistFindings(job.id, findings);

  return result;
}

async function processZapJob(
  job: NonNullable<JobWithTarget>,
  zapProcessing: { filterKind?: ZapFilterKind; source: string },
) {
  const jobOptions = (job.options ?? {}) as Record<string, unknown>;
  let reportPayload: unknown = null;

  if (jobOptions.reportJson) {
    reportPayload = jobOptions.reportJson;
  } else {
    throw new Error(`${job.type} job requires options.reportJson`);
  }

  const findings = normalizeZapAlerts(reportPayload, {
    filterKind: zapProcessing.filterKind,
    source: zapProcessing.source,
  });
  await persistFindings(job.id, findings);

  return {
    alertsIngested: findings.length,
  };
}

export async function processJob(jobId: number) {
  const job = await loadJob(jobId);
  if (!job) {
    return;
  }

  try {
    logger.info({ jobId: job.id, type: job.type }, "Processing scan job");

    const result =
      job.type === "port"
        ? await processPortJob(job)
        : job.type === "subdomain"
          ? await processSubdomainJob(job)
          : job.type === "sqli"
            ? await processZapJob(job, { filterKind: "sqli", source: "sqli_scan" })
            : job.type === "xss"
              ? await processZapJob(job, { filterKind: "xss", source: "xss_scan" })
              : await processZapJob(job, { source: "zap_baseline" });

    await prisma.scanJob.update({
      where: { id: job.id },
      data: {
        status: "completed",
        completedAt: new Date(),
        rawResult: result,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown worker error";

    logger.error({ jobId: job.id, error: message }, "Scan job failed");

    await prisma.scanJob.update({
      where: { id: job.id },
      data: {
        status: "failed",
        completedAt: new Date(),
        errorMessage: message,
      },
    });
  }
}

export async function claimQueuedJobs(take = 20): Promise<number[]> {
  const jobs = await prisma.scanJob.findMany({
    where: { status: "queued" },
    orderBy: { createdAt: "asc" },
    take,
  });

  const claimedIds: number[] = [];

  for (const job of jobs) {
    const claimed = await prisma.scanJob.updateMany({
      where: { id: job.id, status: "queued" },
      data: {
        status: "running",
        startedAt: new Date(),
      },
    });

    if (claimed.count === 0) {
      continue;
    }

    claimedIds.push(job.id);
  }

  return claimedIds;
}

export async function claimAndQueueJobs(take = 20): Promise<number> {
  const claimedIds = await claimQueuedJobs(take);

  for (const jobId of claimedIds) {
    queue.add(async () => processJob(jobId));
  }

  return claimedIds.length;
}

async function drainQueuedJobs() {
  while (true) {
    const claimed = await claimAndQueueJobs();
    await queue.onIdle();

    if (claimed === 0) {
      return;
    }
  }
}

export function kickScanRunner() {
  if (appRunnerActive) {
    return;
  }

  appRunnerActive = true;
  void drainQueuedJobs()
    .catch((error) => {
      logger.error({ error }, "App scan runner failed");
    })
    .finally(() => {
      appRunnerActive = false;
    });
}
