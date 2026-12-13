/**
 * K1 — real access and refresh tokens for a fixture user, signed by the app's own signer with the test
 * secrets. The refresh token has a session row, exactly as after a sign-in, so it can be refreshed.
 */
import { signAccess, signRefresh, refreshTTLMs } from "@/lib/auth/jwt";
import { prisma, newId } from "@/lib/db";
import { ROLE_PERMISSIONS, type TestUser } from "./fixtures";

export async function tokensFor(user: Pick<TestUser, "id" | "roleSlug">) {
  const access = await signAccess(user.id, user.roleSlug, [...ROLE_PERMISSIONS[user.roleSlug]]);
  const jti = newId();
  const refresh = await signRefresh(user.id, jti);
  const t = new Date();
  await prisma.session.create({
    data: {
      id: newId(),
      userId: user.id,
      jti,
      ip: "127.0.0.1",
      userAgent: "vitest",
      expiresAt: new Date(Date.now() + refreshTTLMs()),
      createdAt: t,
      updatedAt: t,
    },
  });
  return { accessToken: access.token, refreshToken: refresh.token, jti };
}
