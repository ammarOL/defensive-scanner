import { setTimeout as delay } from "node:timers/promises";
import { logger } from "@/lib/logger";
import { getWorkerConcurrency } from "@/lib/config";
import { claimAndQueueJobs } from "@/lib/scan-runner";

async function startWorker() {
  logger.info({ concurrency: getWorkerConcurrency() }, "Worker started");

  while (true) {
    await claimAndQueueJobs();
    await delay(1500);
  }
}

startWorker().catch((error) => {
  logger.error({ error }, "Worker crashed");
  process.exit(1);
});
