import type { Prisma } from "@prisma/client";
import { requireSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createScanSchema } from "@/lib/schemas";
import { jsonCreated, jsonError, jsonOk, parseBodyError } from "@/lib/http";
import { kickScanRunner } from "@/lib/scan-runner";
import { isHostAllowlisted } from "@/lib/targets";

export async function GET() {
  const user = await requireSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  kickScanRunner();

  const jobs = await prisma.scanJob.findMany({
    include: {
      target: true,
      findings: true,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return jsonOk({ jobs });
}

export async function POST(request: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  try {
    const payload = createScanSchema.parse(await request.json());

    const target = await prisma.target.findUnique({ where: { id: payload.targetId } });
    if (!target) {
      return jsonError("Target not found", 404);
    }

    if (!(await isHostAllowlisted(target.hostname))) {
      return jsonError("Target is not allowlisted", 403);
    }

    const job = await prisma.scanJob.create({
      data: {
        type: payload.type,
        status: "queued",
        targetId: payload.targetId,
        requestedById: user.id,
        options: payload.options as Prisma.InputJsonValue | undefined,
      },
      include: {
        target: true,
      },
    });

    kickScanRunner();

    return jsonCreated({ job });
  } catch (error) {
    return parseBodyError(error);
  }
}
