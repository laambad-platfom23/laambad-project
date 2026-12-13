import { NextRequest } from "next/server";
import { parseAccess, AccessClaims } from "./jwt";
import { Err } from "@/lib/api/errors";

export type AuthUser = AccessClaims;

export async function optionalAuth(req: NextRequest): Promise<AuthUser | null> {
  const header = req.headers.get("authorization") || "";
  const m = header.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  try {
    return await parseAccess(m[1].trim());
  } catch {
    return null;
  }
}

export async function requireAuth(req: NextRequest): Promise<AuthUser> {
  const user = await optionalAuth(req);
  if (!user) throw Err.unauthorized();
  return user;
}

export function requireRole(user: AuthUser, ...roles: string[]) {
  if (!roles.includes(user.role)) throw Err.forbidden();
}

export function requirePerm(user: AuthUser, ...perms: string[]) {
  const ok = perms.every((p) => user.perms.includes(p));
  if (!ok) throw Err.forbidden();
}

export function requireAnyPerm(user: AuthUser, ...perms: string[]) {
  const ok = perms.some((p) => user.perms.includes(p));
  if (!ok) throw Err.forbidden();
}

/**
 * The client's IP and user agent. The IP is the first `X-Forwarded-For` value, else `X-Real-IP`, else "".
 *
 * C1: this TRUSTS the proxy headers. On Vercel the platform sets them, so they hold the real client
 * address; anywhere else (a self-hosted server without a proxy that overwrites them) a client can forge
 * them and choose its own rate-limit key. Pinned by test/c1-client-ip.unit.test.ts.
 */
export function clientMeta(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "";
  const userAgent = req.headers.get("user-agent") || "";
  return { ip, userAgent };
}

// ── A82: team roles (editor / staff) — see lib/roles.ts ──
import { roleCan, type Cap } from "@/lib/roles";

export function can(user: AuthUser | null | undefined, cap: Cap): boolean {
  return !!user && roleCan(user.role, cap);
}

export function requireCap(user: AuthUser, cap: Cap) {
  if (!roleCan(user.role, cap)) throw Err.forbidden();
}

/** A82: admin or an editor — manages every course and its content (lessons, quizzes, files, live classes) */
export function isContentAdmin(user: AuthUser | null | undefined): boolean {
  return !!user && (user.role === "admin" || roleCan(user.role, "courses.edit"));
}

/** A82: admin, or a team role with this capability */
export function requireAdminOr(user: AuthUser, cap: Cap) {
  if (user.role !== "admin" && !roleCan(user.role, cap)) throw Err.forbidden();
}

/** A82: admin, an instructor, or a team role with this capability */
export function requireTeacherOr(user: AuthUser, cap: Cap) {
  if (user.role !== "admin" && user.role !== "instructor" && !roleCan(user.role, cap)) throw Err.forbidden();
}

/** A82: admin, or a team role with one of these capabilities */
export function requireAnyCap(user: AuthUser, ...caps: Cap[]) {
  if (user.role !== "admin" && !caps.some((c) => roleCan(user.role, c))) throw Err.forbidden();
}
