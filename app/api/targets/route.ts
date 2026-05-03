import { assertAllowlistedHost } from "@/lib/targets";
import { createTargetSchema } from "@/lib/schemas";
import { jsonCreated, jsonError, jsonOk, parseBodyError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await requireSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const targets = await prisma.target.findMany({
    orderBy: { createdAt: "desc" },
  });

  return jsonOk({ targets });
}

export async function POST(request: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  try {
    const payload = createTargetSchema.parse(await request.json());
    const normalized = await assertAllowlistedHost(payload.hostname);

    const target = await prisma.target.upsert({
      where: { hostname: normalized.hostname },
      update: {
        rootDomain: normalized.rootDomain,
      },
      create: {
        hostname: normalized.hostname,
        rootDomain: normalized.rootDomain,
        createdBy: user.id,
      },
    });

    return jsonCreated({ target });
  } catch (error) {
    return parseBodyError(error);
  }
}
