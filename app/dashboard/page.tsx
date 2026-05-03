import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { DashboardClient } from "@/components/dashboard-client";
import { prisma } from "@/lib/prisma";
import { listAllowlistedRoots } from "@/lib/targets";

export default async function DashboardPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  const [targets, jobs, reports, allowlistedRoots] = await Promise.all([
    prisma.target.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.scanJob.findMany({
      include: { target: true, findings: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.report.findMany({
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
      take: 20,
    }),
    listAllowlistedRoots(),
  ]);

  return (
    <DashboardClient
      username={user.username}
      initialTargets={targets}
      initialJobs={jobs}
      initialReports={reports.map((report) => ({
        id: report.id,
        title: report.title,
        createdAt: report.createdAt.toISOString(),
        jobIds: report.jobs.map((job) => job.jobId),
      }))}
      initialAllowlistedRoots={allowlistedRoots}
    />
  );
}
