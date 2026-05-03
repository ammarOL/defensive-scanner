import { requireSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const { id } = await params;
  const numericId = Number(id);

  if (Number.isNaN(numericId)) {
    return jsonError("Invalid scan id", 400);
  }

  const job = await prisma.scanJob.findUnique({
    where: { id: numericId },
    include: {
      target: true,
      findings: true,
    },
  });

  if (!job) {
    return jsonError("Scan not found", 404);
  }

  return jsonOk({ job });
}
