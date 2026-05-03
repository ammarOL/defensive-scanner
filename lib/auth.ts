import { addHours } from "date-fns";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getSessionTtlHours } from "@/lib/config";

const SESSION_COOKIE = "dash_session";

function hashPassword(password: string): string {
  return createHash("sha256").update(password).digest("hex");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);

  if (a.length !== b.length) {
    return false;
  }

  return timingSafeEqual(a, b);
}

export async function ensureDemoUser() {
  const username = process.env.DUMMY_AUTH_USERNAME ?? "demo";
  const password = process.env.DUMMY_AUTH_PASSWORD ?? "demo123";

  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    return existing;
  }

  return prisma.user.create({
    data: {
      username,
      passwordHash: hashPassword(password),
    },
  });
}

export async function createSessionForUser(userId: number): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = addHours(new Date(), getSessionTtlHours());

  await prisma.session.create({
    data: {
      token,
      userId,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
  });

  return token;
}

export async function clearSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (token) {
    await prisma.session.deleteMany({ where: { token } });
  }

  cookieStore.delete(SESSION_COOKIE);
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!session) {
    cookieStore.delete(SESSION_COOKIE);
    return null;
  }

  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } });
    cookieStore.delete(SESSION_COOKIE);
    return null;
  }

  return session.user;
}

export async function requireSessionUser() {
  const user = await getSessionUser();
  if (!user) {
    return null;
  }

  return user;
}

export async function authenticateDummyUser(username: string, password: string) {
  await ensureDemoUser();

  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) {
    return null;
  }

  const expected = user.passwordHash;
  const got = hashPassword(password);

  if (!safeEqual(expected, got)) {
    return null;
  }

  return user;
}
