import { formatISO } from "date-fns";
import type { Finding, ScanJob, Target } from "@prisma/client";

type JobWithData = ScanJob & {
  target: Target;
  findings: Finding[];
};

export function buildReportSummary(jobs: JobWithData[]) {
  const severityCounts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };

  for (const job of jobs) {
    for (const finding of job.findings) {
      const key = finding.severity.toLowerCase() as keyof typeof severityCounts;
      if (key in severityCounts) {
        severityCounts[key] += 1;
      } else {
        severityCounts.info += 1;
      }
    }
  }

  return {
    generatedAt: formatISO(new Date()),
    totalJobs: jobs.length,
    totalFindings: jobs.reduce((acc, job) => acc + job.findings.length, 0),
    severityCounts,
    jobs: jobs.map((job) => ({
      id: job.id,
      type: job.type,
      status: job.status,
      target: job.target.hostname,
      findings: job.findings.map((finding) => ({
        id: finding.id,
        category: finding.category,
        severity: finding.severity,
        title: finding.title,
        source: finding.source,
      })),
    })),
  };
}

export function summaryToHtml(title: string, summary: ReturnType<typeof buildReportSummary>): string {
  const rows = summary.jobs
    .map(
      (job) =>
        `<tr><td>${job.id}</td><td>${job.type}</td><td>${job.target}</td><td>${job.findings.length}</td></tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: system-ui, sans-serif; padding: 24px; }
    table { border-collapse: collapse; width: 100%; margin-top: 16px; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    th { background: #f5f5f5; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <p>Generated at: ${summary.generatedAt}</p>
  <p>Total Jobs: ${summary.totalJobs} | Total Findings: ${summary.totalFindings}</p>
  <p>Severity Counts: ${JSON.stringify(summary.severityCounts)}</p>
  <table>
    <thead><tr><th>Job ID</th><th>Type</th><th>Target</th><th>Findings</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
}
