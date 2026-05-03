import { authenticateDummyUser, createSessionForUser } from "@/lib/auth";
import { jsonError, jsonOk, parseBodyError } from "@/lib/http";
import { loginSchema } from "@/lib/schemas";

export async function POST(request: Request) {
  try {
    const payload = loginSchema.parse(await request.json());
    const user = await authenticateDummyUser(payload.username, payload.password);

    if (!user) {
      return jsonError("Invalid credentials", 401);
    }

    await createSessionForUser(user.id);

    return jsonOk({
      user: {
        id: user.id,
        username: user.username,
      },
    });
  } catch (error) {
    return parseBodyError(error);
  }
}
