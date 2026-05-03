import { getSessionUser } from "@/lib/auth";
import { jsonOk } from "@/lib/http";

export async function GET() {
  const user = await getSessionUser();

  return jsonOk({
    authenticated: Boolean(user),
    user: user
      ? {
          id: user.id,
          username: user.username,
        }
      : null,
  });
}
