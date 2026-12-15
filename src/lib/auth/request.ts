import { NextRequest } from "next/server";
import { parseAccess, AccessClaims } from "./jwt";
import { Err } from "@/lib/api/errors";
import { prisma } from "@/lib/db";

export type AuthUser = AccessClaims;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type AccountRow = { token_version: number; is_active: boolean; role: string; perms: string[] };

/**
 * B3: the account as it is now. One query on the users primary key (Decision 1) gives the token version,
 * whether the account is on, and the role with its permission keys. Null when the account does not exist
 * or was deleted.
 */
async function currentAccount(userId: string): Promise<AccountRow | null> {
  if (!UUID.test(userId)) return null;
  const rows = await prisma.$queryRaw<AccountRow[]>`
    SELECT u.token_version, u.is_active, r.slug AS role,
           COALESCE(array_agg(p.key) FILTER (WHERE p.key IS NOT NULL), '{}') AS perms
      FROM users u
      JOIN roles r ON r.id = u.role_id
      LEFT JOIN role_permissions rp ON rp.role_id = r.id
      LEFT JOIN permissions p ON p.id = rp.permission_id
     WHERE u.id = ${userId}::uuid AND u.deleted_at IS NULL
     GROUP BY u.id, r.slug`;
  return rows[0] ?? null;
}

/**
 * B3: a token counts only while its account is on and, when it carries `tv`, while that matches the account's
 * token_version (a role, active or password change and a delete increase it). Tokens signed before B3 have no
 * `tv`; they are accepted until they expire on their own (at most the access lifetime). Role and permissions
 * always come from the database, never from the token.
 */
async function authenticate(req: NextRequest): Promise<AuthUser | null> {
  const header = req.headers.get("authorization") || "";
  const m = header.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  let claims: AccessClaims;
  try {
    claims = await parseAccess(m[1].trim());
  } catch {
    return null;
  }
  const account = await currentAccount(claims.user_id);
  if (!account || !account.is_active) return null;
  if (claims.tv !== undefined && claims.tv !== account.token_version) return null;
  return { ...claims, role: account.role, perms: account.perms };
}

/** one account read per request: the route and the audit after it share the answer */
const perRequest = new WeakMap<NextRequest, Promise<AuthUser | null>>();

export async function optionalAuth(req: NextRequest): Promise<AuthUser | null> {
  let found = perRequest.get(req);
  if (!found) {
    found = authenticate(req);
    perRequest.set(req, found);
  }
  return found;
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
