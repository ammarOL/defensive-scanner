import { requireSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const { id } = await params;
  const numericId = Number(id);

  if (Number.isNaN(numericId)) {
    return jsonError("Invalid report id", 400);
  }

  const report = await prisma.report.findUnique({
    where: { id: numericId },
    include: {
      jobs: {
        include: {
          job: {
            include: {
              target: true,
            },
          },
        },
      },
    },
  });

  if (!report) {
    return jsonError("Report not found", 404);
  }

  const url = new URL(request.url);
  const format = url.searchParams.get("format");

  if (format === "html") {
    return new Response(report.summaryHtml, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "content-disposition": `attachment; filename="report-${report.id}.html"`,
      },
    });
  }

  if (format === "json") {
    return new Response(JSON.stringify(report.summaryJson, null, 2), {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="report-${report.id}.json"`,
      },
    });
  }

  return jsonOk({ report });
}
