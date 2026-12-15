/**
 * K1 — real access and refresh tokens for a fixture user, signed by the app's own signer with the test
 * secrets. The refresh token has a session row, exactly as after a sign-in, so it can be refreshed.
 */
import { SignJWT } from "jose";
import { signAccess, signRefresh, refreshTTLMs, issuer } from "@/lib/auth/jwt";
import { prisma, newId } from "@/lib/db";
import type { TestUser } from "./fixtures";

/** The permission keys the user's role holds in the database, as a sign-in would put in the token. */
async function rolePermissionKeys(roleSlug: string): Promise<string[]> {
  const rows = await prisma.rolePermission.findMany({
    where: { role: { slug: roleSlug } },
    select: { permission: { select: { key: true } } },
  });
  return rows.map((r) => r.permission.key);
}

export async function tokensFor(user: Pick<TestUser, "id" | "roleSlug">) {
  const { tokenVersion } = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { tokenVersion: true } });
  const access = await signAccess(user.id, user.roleSlug, await rolePermissionKeys(user.roleSlug), tokenVersion);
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

/**
 * An access token with the same claims as a real one but no `tv` (as signed before B3), signed with `secret` and/or `issuer` instead of
 * the app's. For tests of tokens the server must refuse.
 */
export async function accessTokenSignedWith(
  user: Pick<TestUser, "id" | "roleSlug">,
  opts: { secret?: string; issuer?: string },
) {
  const secret = opts.secret ?? process.env.JWT_SECRET!;
  return new SignJWT({ user_id: user.id, role: user.roleSlug, perms: await rolePermissionKeys(user.roleSlug), typ: "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(opts.issuer ?? issuer())
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(new TextEncoder().encode(secret));
}
