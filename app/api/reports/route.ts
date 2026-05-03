import { requireSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonCreated, jsonError, jsonOk, parseBodyError } from "@/lib/http";
import { buildReportSummary, summaryToHtml } from "@/lib/reports";
import { createReportSchema } from "@/lib/schemas";

const REPORT_LIST_LIMIT = 20;

export async function GET() {
  const user = await requireSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const reports = await prisma.report.findMany({
    where: {
      createdById: user.id,
    },
    include: {
      jobs: {
        select: {
          jobId: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
    take: REPORT_LIST_LIMIT,
  });

  return jsonOk({
    reports: reports.map((report) => ({
      id: report.id,
      title: report.title,
      createdAt: report.createdAt,
      jobIds: report.jobs.map((job) => job.jobId),
    })),
  });
}

export async function POST(request: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  try {
    const payload = createReportSchema.parse(await request.json());

    const jobs = await prisma.scanJob.findMany({
      where: {
        id: { in: payload.jobIds },
      },
      include: {
        target: true,
        findings: true,
      },
    });

    if (jobs.length !== payload.jobIds.length) {
      return jsonError("One or more jobs were not found", 404);
    }

    const summary = buildReportSummary(jobs);
    const html = summaryToHtml(payload.title, summary);

    const report = await prisma.report.create({
      data: {
        title: payload.title,
        createdById: user.id,
        summaryJson: summary,
        summaryHtml: html,
        jobs: {
          create: payload.jobIds.map((jobId) => ({ jobId })),
        },
      },
      include: {
        jobs: true,
      },
    });

    return jsonCreated({ report });
  } catch (error) {
    return parseBodyError(error);
  }
}
