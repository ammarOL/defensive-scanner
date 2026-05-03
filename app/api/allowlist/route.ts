import { requireSessionUser } from "@/lib/auth";
import { jsonCreated, jsonError, jsonOk, parseBodyError } from "@/lib/http";
import { createAllowlistRootSchema } from "@/lib/schemas";
import { createAllowlistedRoot, listAllowlistedRoots } from "@/lib/targets";

export async function GET() {
  const user = await requireSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const roots = await listAllowlistedRoots();
  return jsonOk({ roots });
}

export async function POST(request: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  try {
    const payload = createAllowlistRootSchema.parse(await request.json());
    const root = await createAllowlistedRoot(payload.rootDomain, user.id);

    return jsonCreated({
      root: {
        id: root.id,
        rootDomain: root.rootDomain,
        source: "user",
        createdAt: root.createdAt.toISOString(),
      },
    });
  } catch (error) {
    return parseBodyError(error);
  }
}
